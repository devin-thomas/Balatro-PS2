// GENERATED FILE — DO NOT EDIT DIRECTLY. Edit src/engine/*, src/ui/*, src/entry.js and run `node scripts/bundle.mjs`.
import {
    POKER_HANDS as DATA_POKER_HANDS,
    DECKS as DATA_DECKS,
    BLINDS as DATA_BLINDS,
    ENHANCEMENTS as DATA_ENHANCEMENTS,
    JOKERS as DATA_JOKERS,
    TAROTS as DATA_TAROTS,
    PLANETS as DATA_PLANETS,
    SPECTRALS as DATA_SPECTRALS,
    VOUCHERS as DATA_VOUCHERS,
    BOOSTERS as DATA_BOOSTERS,
    TAGS as DATA_TAGS,
    STAKES as DATA_STAKES,
    CHALLENGES as DATA_CHALLENGES,
    CHALLENGE_RULES as DATA_CHALLENGE_RULES,
} from "balatro_data.js";

// ---- src/engine/contracts.js ----
function assertNever(value) {
    throw new Error("Unexpected union variant: " + String(value));
}

// ---- src/engine/rng.js ----
const _dvBuf = new ArrayBuffer(8);
const _dv = new DataView(_dvBuf);
function utf8Bytes(str) {
    const out = [];
    for (let i = 0; i < str.length; i++) {
        let c = str.charCodeAt(i);
        if (c < 0x80) {
            out.push(c);
        } else if (c < 0x800) {
            out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
        } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
            const c2 = str.charCodeAt(++i);
            const cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
            out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
        } else {
            out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
        }
    }
    return out;
}
function luaMod1(x) {
    return x - Math.floor(x);
}
function pseudohash(s) {
    const bytes = utf8Bytes(String(s));
    let num = 1.0;
    for (let i = bytes.length - 1; i >= 0; i--) {
        const b = bytes[i];
        const luaI = i + 1;
        num = luaMod1((1.1239285023 / num) * b * Math.PI + Math.PI * luaI);
    }
    return num;
}
function round13(x) {
    if (!Number.isFinite(x)) return x;
    return Number(x.toFixed(13));
}
const TW_K = [63, 58, 55, 47];
const TW_Q = [31, 19, 24, 21];
const TW_S = [18, 28, 7, 8];
const TW_SH = [1, 6, 9, 17]; // 64 - k
class LuaRandom {
    constructor(loArr, hiArr) {
        this.lo = loArr;
        this.hi = hiArr;
    }
    static seeded(d) {
        const lo = new Uint32Array(4);
        const hi = new Uint32Array(4);
        let cur = d;
        for (let i = 0; i < 4; i++) {
            const mLo = (1 << TW_SH[i]) >>> 0;
            cur = cur * 3.141592653589793 + 2.718281828459045;
            _dv.setFloat64(0, cur, true);
            let uLo = _dv.getUint32(0, true);
            let uHi = _dv.getUint32(4, true);
            if (uHi === 0 && uLo < mLo) {
                const sum = uLo + mLo;
                uLo = sum >>> 0;
                if (sum >= 0x100000000) uHi = (uHi + 1) >>> 0;
            }
            lo[i] = uLo;
            hi[i] = uHi;
        }
        const rs = new LuaRandom(lo, hi);
        for (let i = 0; i < 10; i++) rs.step();
        return rs;
    }
    step() {
        let rLo = 0;
        let rHi = 0;
        for (let i = 0; i < 4; i++) {
            const k = TW_K[i];
            const q = TW_Q[i];
            const s = TW_S[i];
            const sh = TW_SH[i];
            const zLo = this.lo[i];
            const zHi = this.hi[i];
            const slLo = (zLo << q) >>> 0;
            const slHi = ((zHi << q) | (zLo >>> (32 - q))) >>> 0;
            const xLo = (slLo ^ zLo) >>> 0;
            const xHi = (slHi ^ zHi) >>> 0;
            const rshift = k - s; // 45, 30, 48, 39
            let p1Lo = 0;
            let p1Hi = 0;
            if (rshift >= 32) {
                p1Lo = xHi >>> (rshift - 32);
                p1Hi = 0;
            } else {
                p1Lo = ((xLo >>> rshift) | (xHi << (32 - rshift))) >>> 0;
                p1Hi = xHi >>> rshift;
            }
            const mLo = (zLo & ((0xffffffff << sh) >>> 0)) >>> 0;
            const mHi = zHi;
            const p2Lo = (mLo << s) >>> 0;
            const p2Hi = ((mHi << s) | (mLo >>> (32 - s))) >>> 0;
            const nLo = (p1Lo ^ p2Lo) >>> 0;
            const nHi = (p1Hi ^ p2Hi) >>> 0;
            this.lo[i] = nLo;
            this.hi[i] = nHi;
            rLo = (rLo ^ nLo) >>> 0;
            rHi = (rHi ^ nHi) >>> 0;
        }
        return [rLo, rHi];
    }
    random() {
        const [rLo, rHi] = this.step();
        const uLo = rLo >>> 0;
        const uHi = ((rHi & 0x000fffff) | 0x3ff00000) >>> 0;
        _dv.setUint32(0, uLo, true);
        _dv.setUint32(4, uHi, true);
        return _dv.getFloat64(0, true) - 1.0;
    }
    randomRange(m, n) {
        const d = this.random();
        return Math.floor(d * (n - m + 1)) + m;
    }
}
class PickControl {
    constructor(forcedPicks = null) {
        this.log = [];
        this.forced = null;
        if (forcedPicks) {
            this.forced = {
                todo_create: [],
                todo_reroll: [],
                orbital: [],
                ox_most_played: [],
            };
            for (let i = 0; i < forcedPicks.length; i++) {
                const p = forcedPicks[i];
                this.forced[p.kind].push(p);
            }
        }
        this.problems = [];
        this.overridden = 0;
        this.step = 0;
    }
    decide(site, drawn, legal) {
        let hand = drawn;
        if (this.forced) {
            const q = this.forced[site.kind];
            const f = q.shift();
            if (f) {
                if (!legal || legal.includes(f.hand)) {
                    hand = f.hand;
                    if (hand !== drawn) {
                        this.overridden += 1;
                    }
                } else {
                    this.problems.push(`forced ${f.hand} is not a legal outcome at ${site.kind}; kept ${drawn}`);
                }
            } else {
                this.problems.push(`no recorded pick left for ${site.kind}; kept ${drawn}`);
            }
        }
        const entry = { kind: site.kind, hand, step: this.step };
        if (site.sort_id !== undefined) entry.sort_id = site.sort_id;
        if (site.ante !== undefined) entry.ante = site.ante;
        if (site.blind !== undefined) entry.blind = site.blind;
        this.log.push(entry);
        return hand;
    }
    takeLog() {
        const taken = this.log;
        this.log = [];
        return taken;
    }
    unused() {
        if (!this.forced) return [];
        return [
            ...this.forced.todo_create,
            ...this.forced.todo_reroll,
            ...this.forced.orbital,
            ...this.forced.ox_most_played,
        ];
    }
}
class RngState {
    constructor(seed, picks = null) {
        this.seed = String(seed);
        this.hashedSeed = pseudohash(this.seed);
        this.states = Object.create(null);
        this.picks = picks || null;
    }
    pseudoseed(key) {
        let s = this.states[key];
        if (s === undefined) {
            s = pseudohash(key + this.seed);
        }
        s = Math.abs(round13(luaMod1(2.134453429141 + s * 1.72431234)));
        this.states[key] = s;
        return (s + this.hashedSeed) / 2.0;
    }
    random(key) {
        return LuaRandom.seeded(this.pseudoseed(key)).random();
    }
    randomRange(key, min, max) {
        return LuaRandom.seeded(this.pseudoseed(key)).randomRange(min, max);
    }
    pseudoshuffle(arr, key) {
        const seedVal = this.pseudoseed(key);
        const lr = LuaRandom.seeded(seedVal);
        if (arr.length > 0) {
            const first = (arr[0]);
            if (first && first.sortId !== undefined) {
                arr.sort((a, b) => {
                    const sa = ((a)).sortId;
                    const sb = ((b)).sortId;
                    return sa - sb;
                });
            }
        }
        for (let i = arr.length - 1; i >= 1; i--) {
            const j = lr.randomRange(1, i + 1) - 1;
            const tmp = arr[i];
            arr[i] = arr[j];
            arr[j] = tmp;
        }
        return arr;
    }
    pseudorandomElement(arr, key) {
        if (!arr || arr.length === 0) return null;
        const lr = LuaRandom.seeded(this.pseudoseed(key));
        const idx = lr.randomRange(1, arr.length) - 1;
        return arr[idx];
    }
}
const SEED_CHARS = "123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
function generateRandomSeed() {
    let out = "";
    for (let i = 0; i < 8; i++) {
        out += SEED_CHARS[Math.floor(Math.random() * SEED_CHARS.length)];
    }
    return out;
}

// ---- src/engine/items_data.js ----
const ENHANCED_POOL = [
    "m_bonus",
    "m_mult",
    "m_wild",
    "m_glass",
    "m_steel",
    "m_stone",
    "m_gold",
    "m_lucky",
];
const ENHANCEMENTS = {
    m_bonus: { id: "m_bonus", name: "Bonus Card", gx: 1, gy: 1 },
    m_mult:  { id: "m_mult",  name: "Mult Card",  gx: 2, gy: 1 },
    m_wild:  { id: "m_wild",  name: "Wild Card",  gx: 3, gy: 1 },
    m_glass: { id: "m_glass", name: "Glass Card", gx: 5, gy: 1 },
    m_steel: { id: "m_steel", name: "Steel Card", gx: 6, gy: 1 },
    m_stone: { id: "m_stone", name: "Stone Card", gx: 5, gy: 0 },
    m_gold:  { id: "m_gold",  name: "Gold Card",  gx: 6, gy: 0 },
    m_lucky: { id: "m_lucky", name: "Lucky Card", gx: 4, gy: 1 },
};
const JOKER_DEFS = JSON.parse("[{\"id\":\"j_joker\",\"name\":\"Joker\",\"rarity\":1,\"cost\":2,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":0,\"gy\":0,\"config\":{\"mult\":4}},{\"id\":\"j_greedy_joker\",\"name\":\"Greedy Joker\",\"rarity\":1,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":1,\"gy\":1,\"config\":{\"extra\":{\"s_mult\":3,\"suit\":\"Diamonds\"}}},{\"id\":\"j_lusty_joker\",\"name\":\"Lusty Joker\",\"rarity\":1,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":2,\"gy\":1,\"config\":{\"extra\":{\"s_mult\":3,\"suit\":\"Hearts\"}}},{\"id\":\"j_wrathful_joker\",\"name\":\"Wrathful Joker\",\"rarity\":1,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":3,\"gy\":1,\"config\":{\"extra\":{\"s_mult\":3,\"suit\":\"Spades\"}}},{\"id\":\"j_gluttenous_joker\",\"name\":\"Gluttonous Joker\",\"rarity\":1,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":4,\"gy\":1,\"config\":{\"extra\":{\"s_mult\":3,\"suit\":\"Clubs\"}}},{\"id\":\"j_jolly\",\"name\":\"Jolly Joker\",\"rarity\":1,\"cost\":3,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":2,\"gy\":0,\"config\":{\"t_mult\":8,\"type\":\"Pair\"}},{\"id\":\"j_zany\",\"name\":\"Zany Joker\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":3,\"gy\":0,\"config\":{\"t_mult\":12,\"type\":\"Three of a Kind\"}},{\"id\":\"j_mad\",\"name\":\"Mad Joker\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":4,\"gy\":0,\"config\":{\"t_mult\":10,\"type\":\"Two Pair\"}},{\"id\":\"j_crazy\",\"name\":\"Crazy Joker\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":5,\"gy\":0,\"config\":{\"t_mult\":12,\"type\":\"Straight\"}},{\"id\":\"j_droll\",\"name\":\"Droll Joker\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":6,\"gy\":0,\"config\":{\"t_mult\":10,\"type\":\"Flush\"}},{\"id\":\"j_sly\",\"name\":\"Sly Joker\",\"rarity\":1,\"cost\":3,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":10,\"gy\":8,\"config\":{\"t_chips\":50,\"type\":\"Pair\"}},{\"id\":\"j_wily\",\"name\":\"Wily Joker\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":11,\"gy\":8,\"config\":{\"t_chips\":100,\"type\":\"Three of a Kind\"}},{\"id\":\"j_clever\",\"name\":\"Clever Joker\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":12,\"gy\":8,\"config\":{\"t_chips\":80,\"type\":\"Two Pair\"}},{\"id\":\"j_devious\",\"name\":\"Devious Joker\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":13,\"gy\":8,\"config\":{\"t_chips\":100,\"type\":\"Straight\"}},{\"id\":\"j_crafty\",\"name\":\"Crafty Joker\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":14,\"gy\":8,\"config\":{\"t_chips\":80,\"type\":\"Flush\"}},{\"id\":\"j_half\",\"name\":\"Half Joker\",\"rarity\":1,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":7,\"gy\":0,\"config\":{\"extra\":{\"mult\":20,\"size\":3}}},{\"id\":\"j_stencil\",\"name\":\"Joker Stencil\",\"rarity\":2,\"cost\":8,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":7,\"gy\":3,\"config\":{}},{\"id\":\"j_four_fingers\",\"name\":\"Four Fingers\",\"rarity\":2,\"cost\":7,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":6,\"gy\":4,\"config\":{}},{\"id\":\"j_mime\",\"name\":\"Mime\",\"rarity\":2,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":14,\"gy\":0,\"config\":{\"extra\":1}},{\"id\":\"j_credit_card\",\"name\":\"Credit Card\",\"rarity\":1,\"cost\":1,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":0,\"gy\":1,\"config\":{\"extra\":20}},{\"id\":\"j_ceremonial\",\"name\":\"Ceremonial Dagger\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":false,\"eternalCompat\":true,\"gx\":10,\"gy\":3,\"config\":{\"mult\":0}},{\"id\":\"j_banner\",\"name\":\"Banner\",\"rarity\":1,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":6,\"gy\":1,\"config\":{\"extra\":30}},{\"id\":\"j_mystic_summit\",\"name\":\"Mystic Summit\",\"rarity\":1,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":7,\"gy\":1,\"config\":{\"extra\":{\"mult\":15,\"d_remaining\":0}}},{\"id\":\"j_marble\",\"name\":\"Marble Joker\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":8,\"gy\":1,\"config\":{\"extra\":1}},{\"id\":\"j_loyalty_card\",\"name\":\"Loyalty Card\",\"rarity\":2,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":9,\"gy\":1,\"config\":{\"extra\":{\"Xmult\":4,\"every\":5,\"remaining\":\"\\\"5\"}}},{\"id\":\"j_8_ball\",\"name\":\"8 Ball\",\"rarity\":1,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":5,\"gy\":3,\"config\":{\"extra\":4}},{\"id\":\"j_misprint\",\"name\":\"Misprint\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":11,\"gy\":1,\"config\":{\"extra\":{\"max\":23,\"min\":0}}},{\"id\":\"j_dusk\",\"name\":\"Dusk\",\"rarity\":2,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":14,\"gy\":4,\"config\":{\"extra\":1}},{\"id\":\"j_raised_fist\",\"name\":\"Raised Fist\",\"rarity\":1,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":13,\"gy\":1,\"config\":{}},{\"id\":\"j_chaos\",\"name\":\"Chaos the Clown\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":1,\"gy\":0,\"config\":{\"extra\":1}},{\"id\":\"j_fibonacci\",\"name\":\"Fibonacci\",\"rarity\":2,\"cost\":8,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":6,\"gy\":3,\"config\":{\"extra\":8}},{\"id\":\"j_steel_joker\",\"name\":\"Steel Joker\",\"rarity\":2,\"cost\":7,\"enhancementGate\":\"m_steel\",\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":12,\"gy\":1,\"config\":{\"extra\":0.2}},{\"id\":\"j_scary_face\",\"name\":\"Scary Face\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":2,\"gy\":2,\"config\":{\"extra\":30}},{\"id\":\"j_abstract\",\"name\":\"Abstract Joker\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":3,\"gy\":2,\"config\":{\"extra\":3}},{\"id\":\"j_delayed_grat\",\"name\":\"Delayed Gratification\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":4,\"gy\":2,\"config\":{\"extra\":2}},{\"id\":\"j_hack\",\"name\":\"Hack\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":10,\"gy\":1,\"config\":{\"extra\":1}},{\"id\":\"j_pareidolia\",\"name\":\"Pareidolia\",\"rarity\":2,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":6,\"gy\":2,\"config\":{}},{\"id\":\"j_gros_michel\",\"name\":\"Gros Michel\",\"rarity\":1,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":\"gros_michel_extinct\",\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":false,\"gx\":7,\"gy\":4,\"config\":{\"extra\":{\"odds\":6,\"mult\":15}}},{\"id\":\"j_even_steven\",\"name\":\"Even Steven\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":8,\"gy\":2,\"config\":{\"extra\":4}},{\"id\":\"j_odd_todd\",\"name\":\"Odd Todd\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":9,\"gy\":2,\"config\":{\"extra\":31}},{\"id\":\"j_scholar\",\"name\":\"Scholar\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":10,\"gy\":2,\"config\":{\"extra\":{\"mult\":4,\"chips\":20}}},{\"id\":\"j_business\",\"name\":\"Business Card\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":11,\"gy\":2,\"config\":{\"extra\":2}},{\"id\":\"j_supernova\",\"name\":\"Supernova\",\"rarity\":1,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":12,\"gy\":2,\"config\":{\"extra\":1}},{\"id\":\"j_ride_the_bus\",\"name\":\"Ride the Bus\",\"rarity\":1,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":false,\"eternalCompat\":true,\"gx\":1,\"gy\":4,\"config\":{\"extra\":1}},{\"id\":\"j_space\",\"name\":\"Space Joker\",\"rarity\":2,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":8,\"gy\":3,\"config\":{\"extra\":4}},{\"id\":\"j_egg\",\"name\":\"Egg\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":0,\"gy\":6,\"config\":{\"extra\":3}},{\"id\":\"j_burglar\",\"name\":\"Burglar\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":1,\"gy\":6,\"config\":{\"extra\":3}},{\"id\":\"j_blackboard\",\"name\":\"Blackboard\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":2,\"gy\":6,\"config\":{\"extra\":3}},{\"id\":\"j_runner\",\"name\":\"Runner\",\"rarity\":1,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":false,\"eternalCompat\":true,\"gx\":3,\"gy\":6,\"config\":{\"extra\":{\"chips\":0,\"chip_mod\":15}}},{\"id\":\"j_ice_cream\",\"name\":\"Ice Cream\",\"rarity\":1,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":false,\"gx\":4,\"gy\":6,\"config\":{\"extra\":{\"chips\":100,\"chip_mod\":5}}},{\"id\":\"j_dna\",\"name\":\"DNA\",\"rarity\":3,\"cost\":8,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":5,\"gy\":6,\"config\":{}},{\"id\":\"j_splash\",\"name\":\"Splash\",\"rarity\":1,\"cost\":3,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":6,\"gy\":6,\"config\":{}},{\"id\":\"j_blue_joker\",\"name\":\"Blue Joker\",\"rarity\":1,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":7,\"gy\":6,\"config\":{\"extra\":2}},{\"id\":\"j_sixth_sense\",\"name\":\"Sixth Sense\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":8,\"gy\":6,\"config\":{}},{\"id\":\"j_constellation\",\"name\":\"Constellation\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":false,\"eternalCompat\":true,\"gx\":9,\"gy\":6,\"config\":{\"extra\":0.1,\"Xmult\":1}},{\"id\":\"j_hiker\",\"name\":\"Hiker\",\"rarity\":2,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":10,\"gy\":6,\"config\":{\"extra\":5}},{\"id\":\"j_faceless\",\"name\":\"Faceless Joker\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":11,\"gy\":6,\"config\":{\"extra\":{\"dollars\":5,\"faces\":3}}},{\"id\":\"j_green_joker\",\"name\":\"Green Joker\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":false,\"eternalCompat\":true,\"gx\":12,\"gy\":6,\"config\":{\"extra\":{\"hand_add\":1,\"discard_sub\":1}}},{\"id\":\"j_superposition\",\"name\":\"Superposition\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":13,\"gy\":6,\"config\":{}},{\"id\":\"j_todo_list\",\"name\":\"To Do List\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":14,\"gy\":6,\"config\":{\"extra\":{\"dollars\":4,\"poker_hand\":\"'High\"}}},{\"id\":\"j_cavendish\",\"name\":\"Cavendish\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":\"gros_michel_extinct\",\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":false,\"gx\":0,\"gy\":7,\"config\":{\"extra\":{\"odds\":1000,\"Xmult\":3}}},{\"id\":\"j_card_sharp\",\"name\":\"Card Sharp\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":1,\"gy\":7,\"config\":{\"extra\":{\"Xmult\":3}}},{\"id\":\"j_red_card\",\"name\":\"Red Card\",\"rarity\":1,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":false,\"eternalCompat\":true,\"gx\":2,\"gy\":7,\"config\":{\"extra\":3}},{\"id\":\"j_madness\",\"name\":\"Madness\",\"rarity\":2,\"cost\":7,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":false,\"eternalCompat\":true,\"gx\":3,\"gy\":7,\"config\":{\"extra\":0.5}},{\"id\":\"j_square\",\"name\":\"Square Joker\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":false,\"eternalCompat\":true,\"gx\":4,\"gy\":7,\"config\":{\"extra\":{\"chips\":0,\"chip_mod\":4}}},{\"id\":\"j_seance\",\"name\":\"Seance\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":5,\"gy\":7,\"config\":{\"extra\":{\"poker_hand\":\"'Straight\"}}},{\"id\":\"j_riff_raff\",\"name\":\"Riff-raff\",\"rarity\":1,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":6,\"gy\":7,\"config\":{\"extra\":2}},{\"id\":\"j_vampire\",\"name\":\"Vampire\",\"rarity\":2,\"cost\":7,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":false,\"eternalCompat\":true,\"gx\":7,\"gy\":7,\"config\":{\"extra\":0.1,\"Xmult\":1}},{\"id\":\"j_shortcut\",\"name\":\"Shortcut\",\"rarity\":2,\"cost\":7,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":8,\"gy\":7,\"config\":{}},{\"id\":\"j_hologram\",\"name\":\"Hologram\",\"rarity\":2,\"cost\":7,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":false,\"eternalCompat\":true,\"gx\":9,\"gy\":7,\"config\":{\"extra\":0.25,\"Xmult\":1}},{\"id\":\"j_vagabond\",\"name\":\"Vagabond\",\"rarity\":3,\"cost\":8,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":10,\"gy\":7,\"config\":{\"extra\":4}},{\"id\":\"j_baron\",\"name\":\"Baron\",\"rarity\":3,\"cost\":8,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":11,\"gy\":7,\"config\":{\"extra\":1.5}},{\"id\":\"j_cloud_9\",\"name\":\"Cloud 9\",\"rarity\":2,\"cost\":7,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":12,\"gy\":7,\"config\":{\"extra\":1}},{\"id\":\"j_rocket\",\"name\":\"Rocket\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":false,\"eternalCompat\":true,\"gx\":13,\"gy\":7,\"config\":{\"extra\":{\"dollars\":1,\"increase\":2}}},{\"id\":\"j_obelisk\",\"name\":\"Obelisk\",\"rarity\":3,\"cost\":8,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":false,\"eternalCompat\":true,\"gx\":14,\"gy\":7,\"config\":{\"extra\":0.2,\"Xmult\":1}},{\"id\":\"j_midas_mask\",\"name\":\"Midas Mask\",\"rarity\":2,\"cost\":7,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":0,\"gy\":8,\"config\":{}},{\"id\":\"j_luchador\",\"name\":\"Luchador\",\"rarity\":2,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":false,\"gx\":1,\"gy\":8,\"config\":{}},{\"id\":\"j_photograph\",\"name\":\"Photograph\",\"rarity\":1,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":2,\"gy\":8,\"config\":{\"extra\":2}},{\"id\":\"j_gift\",\"name\":\"Gift Card\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":3,\"gy\":8,\"config\":{\"extra\":1}},{\"id\":\"j_turtle_bean\",\"name\":\"Turtle Bean\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":false,\"gx\":4,\"gy\":8,\"config\":{\"extra\":{\"h_size\":5,\"h_mod\":1}}},{\"id\":\"j_erosion\",\"name\":\"Erosion\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":5,\"gy\":8,\"config\":{\"extra\":4}},{\"id\":\"j_reserved_parking\",\"name\":\"Reserved Parking\",\"rarity\":1,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":6,\"gy\":8,\"config\":{\"extra\":{\"odds\":2,\"dollars\":1}}},{\"id\":\"j_mail\",\"name\":\"Mail-In Rebate\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":7,\"gy\":8,\"config\":{\"extra\":5}},{\"id\":\"j_to_the_moon\",\"name\":\"To the Moon\",\"rarity\":2,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":8,\"gy\":8,\"config\":{\"extra\":1}},{\"id\":\"j_hallucination\",\"name\":\"Hallucination\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":9,\"gy\":8,\"config\":{\"extra\":2}},{\"id\":\"j_fortune_teller\",\"name\":\"Fortune Teller\",\"rarity\":1,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":12,\"gy\":3,\"config\":{\"extra\":1}},{\"id\":\"j_juggler\",\"name\":\"Juggler\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":10,\"gy\":0,\"config\":{\"h_size\":1}},{\"id\":\"j_drunkard\",\"name\":\"Drunkard\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":11,\"gy\":0,\"config\":{\"d_size\":1}},{\"id\":\"j_stone\",\"name\":\"Stone Joker\",\"rarity\":2,\"cost\":6,\"enhancementGate\":\"m_stone\",\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":9,\"gy\":0,\"config\":{\"extra\":25}},{\"id\":\"j_golden\",\"name\":\"Golden Joker\",\"rarity\":1,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":14,\"gy\":1,\"config\":{\"extra\":4}},{\"id\":\"j_lucky_cat\",\"name\":\"Lucky Cat\",\"rarity\":2,\"cost\":6,\"enhancementGate\":\"m_lucky\",\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":false,\"eternalCompat\":true,\"gx\":0,\"gy\":9,\"config\":{\"Xmult\":1,\"extra\":0.25}},{\"id\":\"j_baseball\",\"name\":\"Baseball Card\",\"rarity\":3,\"cost\":8,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":1,\"gy\":9,\"config\":{\"extra\":1.5}},{\"id\":\"j_bull\",\"name\":\"Bull\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":2,\"gy\":9,\"config\":{\"extra\":2}},{\"id\":\"j_diet_cola\",\"name\":\"Diet Cola\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":false,\"gx\":3,\"gy\":9,\"config\":{}},{\"id\":\"j_trading\",\"name\":\"Trading Card\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":4,\"gy\":9,\"config\":{\"extra\":3}},{\"id\":\"j_flash\",\"name\":\"Flash Card\",\"rarity\":2,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":false,\"eternalCompat\":true,\"gx\":5,\"gy\":9,\"config\":{\"extra\":2,\"mult\":0}},{\"id\":\"j_popcorn\",\"name\":\"Popcorn\",\"rarity\":1,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":false,\"gx\":6,\"gy\":9,\"config\":{\"mult\":20,\"extra\":4}},{\"id\":\"j_trousers\",\"name\":\"Spare Trousers\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":false,\"eternalCompat\":true,\"gx\":9,\"gy\":9,\"config\":{\"extra\":2}},{\"id\":\"j_ancient\",\"name\":\"Ancient Joker\",\"rarity\":3,\"cost\":8,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":12,\"gy\":9,\"config\":{\"extra\":1.5}},{\"id\":\"j_ramen\",\"name\":\"Ramen\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":false,\"gx\":7,\"gy\":9,\"config\":{\"Xmult\":2,\"extra\":0.01}},{\"id\":\"j_walkie_talkie\",\"name\":\"Walkie Talkie\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":13,\"gy\":9,\"config\":{\"extra\":{\"chips\":10,\"mult\":4}}},{\"id\":\"j_selzer\",\"name\":\"Seltzer\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":false,\"gx\":8,\"gy\":9,\"config\":{\"extra\":10}},{\"id\":\"j_castle\",\"name\":\"Castle\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":false,\"eternalCompat\":true,\"gx\":14,\"gy\":9,\"config\":{\"extra\":{\"chips\":0,\"chip_mod\":3}}},{\"id\":\"j_smiley\",\"name\":\"Smiley Face\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":11,\"gy\":9,\"config\":{\"extra\":5}},{\"id\":\"j_campfire\",\"name\":\"Campfire\",\"rarity\":3,\"cost\":9,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":10,\"gy\":9,\"config\":{\"extra\":0.25}},{\"id\":\"j_ticket\",\"name\":\"Golden Ticket\",\"rarity\":1,\"cost\":5,\"enhancementGate\":\"m_gold\",\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":5,\"gy\":2,\"config\":{\"extra\":4}},{\"id\":\"j_mr_bones\",\"name\":\"Mr. Bones\",\"rarity\":2,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":false,\"gx\":13,\"gy\":2,\"config\":{}},{\"id\":\"j_acrobat\",\"name\":\"Acrobat\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":12,\"gy\":0,\"config\":{\"extra\":3}},{\"id\":\"j_sock_and_buskin\",\"name\":\"Sock and Buskin\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":13,\"gy\":0,\"config\":{\"extra\":1}},{\"id\":\"j_swashbuckler\",\"name\":\"Swashbuckler\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":14,\"gy\":3,\"config\":{\"mult\":1}},{\"id\":\"j_troubadour\",\"name\":\"Troubadour\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":5,\"gy\":1,\"config\":{\"extra\":{\"h_size\":2,\"h_plays\":-1}}},{\"id\":\"j_certificate\",\"name\":\"Certificate\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":13,\"gy\":5,\"config\":{}},{\"id\":\"j_smeared\",\"name\":\"Smeared Joker\",\"rarity\":2,\"cost\":7,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":4,\"gy\":4,\"config\":{}},{\"id\":\"j_throwback\",\"name\":\"Throwback\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":0,\"gy\":5,\"config\":{\"extra\":0.25}},{\"id\":\"j_hanging_chad\",\"name\":\"Hanging Chad\",\"rarity\":1,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":9,\"gy\":4,\"config\":{\"extra\":2}},{\"id\":\"j_rough_gem\",\"name\":\"Rough Gem\",\"rarity\":2,\"cost\":7,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":4,\"gy\":5,\"config\":{\"extra\":1}},{\"id\":\"j_bloodstone\",\"name\":\"Bloodstone\",\"rarity\":2,\"cost\":7,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":5,\"gy\":5,\"config\":{\"extra\":{\"odds\":2,\"Xmult\":1.5}}},{\"id\":\"j_arrowhead\",\"name\":\"Arrowhead\",\"rarity\":2,\"cost\":7,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":6,\"gy\":5,\"config\":{\"extra\":50}},{\"id\":\"j_onyx_agate\",\"name\":\"Onyx Agate\",\"rarity\":2,\"cost\":7,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":7,\"gy\":5,\"config\":{\"extra\":7}},{\"id\":\"j_glass\",\"name\":\"Glass Joker\",\"rarity\":2,\"cost\":6,\"enhancementGate\":\"m_glass\",\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":false,\"eternalCompat\":true,\"gx\":1,\"gy\":2,\"config\":{\"extra\":0.75,\"Xmult\":1}},{\"id\":\"j_ring_master\",\"name\":\"Showman\",\"rarity\":2,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":11,\"gy\":3,\"config\":{}},{\"id\":\"j_flower_pot\",\"name\":\"Flower Pot\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":0,\"gy\":4,\"config\":{\"extra\":3}},{\"id\":\"j_blueprint\",\"name\":\"Blueprint\",\"rarity\":3,\"cost\":10,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":0,\"gy\":2,\"config\":{}},{\"id\":\"j_wee\",\"name\":\"Wee Joker\",\"rarity\":3,\"cost\":8,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":false,\"eternalCompat\":true,\"gx\":0,\"gy\":0,\"config\":{\"extra\":{\"chips\":0,\"chip_mod\":8}}},{\"id\":\"j_merry_andy\",\"name\":\"Merry Andy\",\"rarity\":2,\"cost\":7,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":8,\"gy\":0,\"config\":{\"d_size\":3,\"h_size\":-1}},{\"id\":\"j_oops\",\"name\":\"Oops! All 6s\",\"rarity\":2,\"cost\":4,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":5,\"gy\":4,\"config\":{}},{\"id\":\"j_idol\",\"name\":\"The Idol\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":1,\"gy\":5,\"config\":{\"extra\":2}},{\"id\":\"j_seeing_double\",\"name\":\"Seeing Double\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":14,\"gy\":2,\"config\":{\"extra\":2}},{\"id\":\"j_matador\",\"name\":\"Matador\",\"rarity\":2,\"cost\":7,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":9,\"gy\":3,\"config\":{\"extra\":8}},{\"id\":\"j_hit_the_road\",\"name\":\"Hit the Road\",\"rarity\":3,\"cost\":8,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":13,\"gy\":3,\"config\":{\"extra\":0.5}},{\"id\":\"j_duo\",\"name\":\"The Duo\",\"rarity\":3,\"cost\":8,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":0,\"gy\":3,\"config\":{\"Xmult\":2,\"type\":\"Pair\"}},{\"id\":\"j_trio\",\"name\":\"The Trio\",\"rarity\":3,\"cost\":8,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":1,\"gy\":3,\"config\":{\"Xmult\":3,\"type\":\"Three of a Kind\"}},{\"id\":\"j_family\",\"name\":\"The Family\",\"rarity\":3,\"cost\":8,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":2,\"gy\":3,\"config\":{\"Xmult\":4,\"type\":\"Four of a Kind\"}},{\"id\":\"j_order\",\"name\":\"The Order\",\"rarity\":3,\"cost\":8,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":3,\"gy\":3,\"config\":{\"Xmult\":3,\"type\":\"Straight\"}},{\"id\":\"j_tribe\",\"name\":\"The Tribe\",\"rarity\":3,\"cost\":8,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":4,\"gy\":3,\"config\":{\"Xmult\":2,\"type\":\"Flush\"}},{\"id\":\"j_stuntman\",\"name\":\"Stuntman\",\"rarity\":3,\"cost\":7,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":8,\"gy\":4,\"config\":{\"extra\":{\"h_size\":2,\"chip_mod\":250}}},{\"id\":\"j_invisible\",\"name\":\"Invisible Joker\",\"rarity\":3,\"cost\":8,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":false,\"gx\":11,\"gy\":4,\"config\":{\"extra\":2}},{\"id\":\"j_brainstorm\",\"name\":\"Brainstorm\",\"rarity\":3,\"cost\":10,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":2,\"gy\":5,\"config\":{}},{\"id\":\"j_satellite\",\"name\":\"Satellite\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":3,\"gy\":5,\"config\":{\"extra\":1}},{\"id\":\"j_shoot_the_moon\",\"name\":\"Shoot the Moon\",\"rarity\":1,\"cost\":5,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":2,\"gy\":4,\"config\":{\"extra\":13}},{\"id\":\"j_drivers_license\",\"name\":\"Driver's License\",\"rarity\":3,\"cost\":7,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":10,\"gy\":4,\"config\":{\"extra\":3}},{\"id\":\"j_cartomancer\",\"name\":\"Cartomancer\",\"rarity\":2,\"cost\":6,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":7,\"gy\":2,\"config\":{}},{\"id\":\"j_astronomer\",\"name\":\"Astronomer\",\"rarity\":2,\"cost\":8,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":12,\"gy\":4,\"config\":{}},{\"id\":\"j_burnt\",\"name\":\"Burnt Joker\",\"rarity\":3,\"cost\":8,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":13,\"gy\":4,\"config\":{\"h_size\":0,\"extra\":4}},{\"id\":\"j_bootstraps\",\"name\":\"Bootstraps\",\"rarity\":2,\"cost\":7,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":14,\"gy\":5,\"config\":{\"extra\":{\"mult\":2,\"dollars\":5}}},{\"id\":\"j_caino\",\"name\":\"Caino\",\"rarity\":4,\"cost\":20,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":8,\"gy\":5,\"config\":{\"extra\":1}},{\"id\":\"j_triboulet\",\"name\":\"Triboulet\",\"rarity\":4,\"cost\":20,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":9,\"gy\":5,\"config\":{\"extra\":2}},{\"id\":\"j_yorick\",\"name\":\"Yorick\",\"rarity\":4,\"cost\":20,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":10,\"gy\":5,\"config\":{\"extra\":{\"xmult\":1,\"discards\":23}}},{\"id\":\"j_chicot\",\"name\":\"Chicot\",\"rarity\":4,\"cost\":20,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":false,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":11,\"gy\":5,\"config\":{}},{\"id\":\"j_perkeo\",\"name\":\"Perkeo\",\"rarity\":4,\"cost\":20,\"enhancementGate\":null,\"noPoolFlag\":null,\"yesPoolFlag\":null,\"blueprintCompat\":true,\"perishableCompat\":true,\"eternalCompat\":true,\"gx\":12,\"gy\":5,\"config\":{}}]");
const TAROT_DEFS = JSON.parse("[{\"id\":\"c_fool\",\"name\":\"The Fool\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":0,\"gy\":0,\"config\":{}},{\"id\":\"c_magician\",\"name\":\"The Magician\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":2,\"minHighlighted\":1,\"hidden\":false,\"gx\":1,\"gy\":0,\"config\":{\"mod_conv\":\"m_lucky\",\"max_highlighted\":2}},{\"id\":\"c_high_priestess\",\"name\":\"The High Priestess\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":2,\"gy\":0,\"config\":{\"planets\":2}},{\"id\":\"c_empress\",\"name\":\"The Empress\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":2,\"minHighlighted\":1,\"hidden\":false,\"gx\":3,\"gy\":0,\"config\":{\"mod_conv\":\"m_mult\",\"max_highlighted\":2}},{\"id\":\"c_emperor\",\"name\":\"The Emperor\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":4,\"gy\":0,\"config\":{\"tarots\":2}},{\"id\":\"c_heirophant\",\"name\":\"The Hierophant\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":2,\"minHighlighted\":1,\"hidden\":false,\"gx\":5,\"gy\":0,\"config\":{\"mod_conv\":\"m_bonus\",\"max_highlighted\":2}},{\"id\":\"c_lovers\",\"name\":\"The Lovers\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":1,\"minHighlighted\":1,\"hidden\":false,\"gx\":6,\"gy\":0,\"config\":{\"mod_conv\":\"m_wild\",\"max_highlighted\":1}},{\"id\":\"c_chariot\",\"name\":\"The Chariot\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":1,\"minHighlighted\":1,\"hidden\":false,\"gx\":7,\"gy\":0,\"config\":{\"mod_conv\":\"m_steel\",\"max_highlighted\":1}},{\"id\":\"c_justice\",\"name\":\"Justice\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":1,\"minHighlighted\":1,\"hidden\":false,\"gx\":8,\"gy\":0,\"config\":{\"mod_conv\":\"m_glass\",\"max_highlighted\":1}},{\"id\":\"c_hermit\",\"name\":\"The Hermit\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":9,\"gy\":0,\"config\":{\"extra\":20}},{\"id\":\"c_wheel_of_fortune\",\"name\":\"The Wheel of Fortune\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":0,\"gy\":1,\"config\":{\"extra\":4}},{\"id\":\"c_strength\",\"name\":\"Strength\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":2,\"minHighlighted\":1,\"hidden\":false,\"gx\":1,\"gy\":1,\"config\":{\"mod_conv\":\"up_rank\",\"max_highlighted\":2}},{\"id\":\"c_hanged_man\",\"name\":\"The Hanged Man\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":2,\"minHighlighted\":1,\"hidden\":false,\"gx\":2,\"gy\":1,\"config\":{\"remove_card\":true,\"max_highlighted\":2}},{\"id\":\"c_death\",\"name\":\"Death\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":2,\"minHighlighted\":2,\"hidden\":false,\"gx\":3,\"gy\":1,\"config\":{\"mod_conv\":\"card\",\"max_highlighted\":2,\"min_highlighted\":2}},{\"id\":\"c_temperance\",\"name\":\"Temperance\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":4,\"gy\":1,\"config\":{\"extra\":50}},{\"id\":\"c_devil\",\"name\":\"The Devil\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":1,\"minHighlighted\":1,\"hidden\":false,\"gx\":5,\"gy\":1,\"config\":{\"mod_conv\":\"m_gold\",\"max_highlighted\":1}},{\"id\":\"c_tower\",\"name\":\"The Tower\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":1,\"minHighlighted\":1,\"hidden\":false,\"gx\":6,\"gy\":1,\"config\":{\"mod_conv\":\"m_stone\",\"max_highlighted\":1}},{\"id\":\"c_star\",\"name\":\"The Star\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":3,\"minHighlighted\":1,\"hidden\":false,\"gx\":7,\"gy\":1,\"config\":{\"suit_conv\":\"Diamonds\",\"max_highlighted\":3}},{\"id\":\"c_moon\",\"name\":\"The Moon\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":3,\"minHighlighted\":1,\"hidden\":false,\"gx\":8,\"gy\":1,\"config\":{\"suit_conv\":\"Clubs\",\"max_highlighted\":3}},{\"id\":\"c_sun\",\"name\":\"The Sun\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":3,\"minHighlighted\":1,\"hidden\":false,\"gx\":9,\"gy\":1,\"config\":{\"suit_conv\":\"Hearts\",\"max_highlighted\":3}},{\"id\":\"c_judgement\",\"name\":\"Judgement\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":0,\"gy\":2,\"config\":{}},{\"id\":\"c_world\",\"name\":\"The World\",\"set\":\"Tarot\",\"cost\":3,\"maxHighlighted\":3,\"minHighlighted\":1,\"hidden\":false,\"gx\":1,\"gy\":2,\"config\":{\"suit_conv\":\"Spades\",\"max_highlighted\":3}}]");
const PLANET_DEFS = JSON.parse("[{\"id\":\"c_mercury\",\"name\":\"Mercury\",\"set\":\"Planet\",\"cost\":3,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":0,\"gy\":3,\"config\":{\"hand_type\":\"Pair\"},\"handType\":\"Pair\",\"softlock\":false},{\"id\":\"c_venus\",\"name\":\"Venus\",\"set\":\"Planet\",\"cost\":3,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":1,\"gy\":3,\"config\":{\"hand_type\":\"Three of a Kind\"},\"handType\":\"Three of a Kind\",\"softlock\":false},{\"id\":\"c_earth\",\"name\":\"Earth\",\"set\":\"Planet\",\"cost\":3,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":2,\"gy\":3,\"config\":{\"hand_type\":\"Full House\"},\"handType\":\"Full House\",\"softlock\":false},{\"id\":\"c_mars\",\"name\":\"Mars\",\"set\":\"Planet\",\"cost\":3,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":3,\"gy\":3,\"config\":{\"hand_type\":\"Four of a Kind\"},\"handType\":\"Four of a Kind\",\"softlock\":false},{\"id\":\"c_jupiter\",\"name\":\"Jupiter\",\"set\":\"Planet\",\"cost\":3,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":4,\"gy\":3,\"config\":{\"hand_type\":\"Flush\"},\"handType\":\"Flush\",\"softlock\":false},{\"id\":\"c_saturn\",\"name\":\"Saturn\",\"set\":\"Planet\",\"cost\":3,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":5,\"gy\":3,\"config\":{\"hand_type\":\"Straight\"},\"handType\":\"Straight\",\"softlock\":false},{\"id\":\"c_uranus\",\"name\":\"Uranus\",\"set\":\"Planet\",\"cost\":3,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":6,\"gy\":3,\"config\":{\"hand_type\":\"Two Pair\"},\"handType\":\"Two Pair\",\"softlock\":false},{\"id\":\"c_neptune\",\"name\":\"Neptune\",\"set\":\"Planet\",\"cost\":3,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":7,\"gy\":3,\"config\":{\"hand_type\":\"Straight Flush\"},\"handType\":\"Straight Flush\",\"softlock\":false},{\"id\":\"c_pluto\",\"name\":\"Pluto\",\"set\":\"Planet\",\"cost\":3,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":8,\"gy\":3,\"config\":{\"hand_type\":\"High Card\"},\"handType\":\"High Card\",\"softlock\":false},{\"id\":\"c_planet_x\",\"name\":\"Planet X\",\"set\":\"Planet\",\"cost\":3,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":9,\"gy\":2,\"config\":{\"hand_type\":\"Five of a Kind\",\"softlock\":true},\"handType\":\"Five of a Kind\",\"softlock\":true},{\"id\":\"c_ceres\",\"name\":\"Ceres\",\"set\":\"Planet\",\"cost\":3,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":8,\"gy\":2,\"config\":{\"hand_type\":\"Flush House\",\"softlock\":true},\"handType\":\"Flush House\",\"softlock\":true},{\"id\":\"c_eris\",\"name\":\"Eris\",\"set\":\"Planet\",\"cost\":3,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":3,\"gy\":2,\"config\":{\"hand_type\":\"Flush Five\",\"softlock\":true},\"handType\":\"Flush Five\",\"softlock\":true}]");
const SPECTRAL_DEFS = JSON.parse("[{\"id\":\"c_familiar\",\"name\":\"Familiar\",\"set\":\"Spectral\",\"cost\":4,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":0,\"gy\":4,\"config\":{\"remove_card\":true,\"extra\":3}},{\"id\":\"c_grim\",\"name\":\"Grim\",\"set\":\"Spectral\",\"cost\":4,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":1,\"gy\":4,\"config\":{\"remove_card\":true,\"extra\":2}},{\"id\":\"c_incantation\",\"name\":\"Incantation\",\"set\":\"Spectral\",\"cost\":4,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":2,\"gy\":4,\"config\":{\"remove_card\":true,\"extra\":4}},{\"id\":\"c_talisman\",\"name\":\"Talisman\",\"set\":\"Spectral\",\"cost\":4,\"maxHighlighted\":1,\"minHighlighted\":1,\"hidden\":false,\"gx\":3,\"gy\":4,\"config\":{\"extra\":\"Gold\",\"max_highlighted\":1}},{\"id\":\"c_aura\",\"name\":\"Aura\",\"set\":\"Spectral\",\"cost\":4,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":4,\"gy\":4,\"config\":{}},{\"id\":\"c_wraith\",\"name\":\"Wraith\",\"set\":\"Spectral\",\"cost\":4,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":5,\"gy\":4,\"config\":{}},{\"id\":\"c_sigil\",\"name\":\"Sigil\",\"set\":\"Spectral\",\"cost\":4,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":6,\"gy\":4,\"config\":{}},{\"id\":\"c_ouija\",\"name\":\"Ouija\",\"set\":\"Spectral\",\"cost\":4,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":7,\"gy\":4,\"config\":{}},{\"id\":\"c_ectoplasm\",\"name\":\"Ectoplasm\",\"set\":\"Spectral\",\"cost\":4,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":8,\"gy\":4,\"config\":{}},{\"id\":\"c_immolate\",\"name\":\"Immolate\",\"set\":\"Spectral\",\"cost\":4,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":9,\"gy\":4,\"config\":{\"extra\":{\"destroy\":5,\"dollars\":20},\"remove_card\":true}},{\"id\":\"c_ankh\",\"name\":\"Ankh\",\"set\":\"Spectral\",\"cost\":4,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":0,\"gy\":5,\"config\":{\"extra\":2}},{\"id\":\"c_deja_vu\",\"name\":\"Deja Vu\",\"set\":\"Spectral\",\"cost\":4,\"maxHighlighted\":1,\"minHighlighted\":1,\"hidden\":false,\"gx\":1,\"gy\":5,\"config\":{\"extra\":\"Red\",\"max_highlighted\":1}},{\"id\":\"c_hex\",\"name\":\"Hex\",\"set\":\"Spectral\",\"cost\":4,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":false,\"gx\":2,\"gy\":5,\"config\":{\"extra\":2}},{\"id\":\"c_trance\",\"name\":\"Trance\",\"set\":\"Spectral\",\"cost\":4,\"maxHighlighted\":1,\"minHighlighted\":1,\"hidden\":false,\"gx\":3,\"gy\":5,\"config\":{\"extra\":\"Blue\",\"max_highlighted\":1}},{\"id\":\"c_medium\",\"name\":\"Medium\",\"set\":\"Spectral\",\"cost\":4,\"maxHighlighted\":1,\"minHighlighted\":1,\"hidden\":false,\"gx\":4,\"gy\":5,\"config\":{\"extra\":\"Purple\",\"max_highlighted\":1}},{\"id\":\"c_cryptid\",\"name\":\"Cryptid\",\"set\":\"Spectral\",\"cost\":4,\"maxHighlighted\":1,\"minHighlighted\":1,\"hidden\":false,\"gx\":5,\"gy\":5,\"config\":{\"extra\":2,\"max_highlighted\":1}},{\"id\":\"c_soul\",\"name\":\"The Soul\",\"set\":\"Spectral\",\"cost\":4,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":true,\"gx\":2,\"gy\":2,\"config\":{}},{\"id\":\"c_black_hole\",\"name\":\"Black Hole\",\"set\":\"Spectral\",\"cost\":4,\"maxHighlighted\":0,\"minHighlighted\":0,\"hidden\":true,\"gx\":9,\"gy\":3,\"config\":{}}]");
const VOUCHER_DEFS = JSON.parse("[{\"id\":\"v_overstock_norm\",\"name\":\"Overstock\",\"cost\":10,\"requires\":null,\"gx\":0,\"gy\":0,\"config\":{}},{\"id\":\"v_overstock_plus\",\"name\":\"Overstock Plus\",\"cost\":10,\"requires\":\"v_overstock_norm\",\"gx\":0,\"gy\":1,\"config\":{}},{\"id\":\"v_clearance_sale\",\"name\":\"Clearance Sale\",\"cost\":10,\"requires\":null,\"gx\":3,\"gy\":0,\"config\":{\"extra\":25}},{\"id\":\"v_liquidation\",\"name\":\"Liquidation\",\"cost\":10,\"requires\":\"v_clearance_sale\",\"gx\":3,\"gy\":1,\"config\":{\"extra\":50}},{\"id\":\"v_hone\",\"name\":\"Hone\",\"cost\":10,\"requires\":null,\"gx\":4,\"gy\":0,\"config\":{\"extra\":2}},{\"id\":\"v_glow_up\",\"name\":\"Glow Up\",\"cost\":10,\"requires\":\"v_hone\",\"gx\":4,\"gy\":1,\"config\":{\"extra\":4}},{\"id\":\"v_reroll_surplus\",\"name\":\"Reroll Surplus\",\"cost\":10,\"requires\":null,\"gx\":0,\"gy\":2,\"config\":{\"extra\":2}},{\"id\":\"v_reroll_glut\",\"name\":\"Reroll Glut\",\"cost\":10,\"requires\":\"v_reroll_surplus\",\"gx\":0,\"gy\":3,\"config\":{\"extra\":2}},{\"id\":\"v_crystal_ball\",\"name\":\"Crystal Ball\",\"cost\":10,\"requires\":null,\"gx\":2,\"gy\":2,\"config\":{\"extra\":3}},{\"id\":\"v_omen_globe\",\"name\":\"Omen Globe\",\"cost\":10,\"requires\":\"v_crystal_ball\",\"gx\":2,\"gy\":3,\"config\":{\"extra\":4}},{\"id\":\"v_telescope\",\"name\":\"Telescope\",\"cost\":10,\"requires\":null,\"gx\":3,\"gy\":2,\"config\":{\"extra\":3}},{\"id\":\"v_observatory\",\"name\":\"Observatory\",\"cost\":10,\"requires\":\"v_telescope\",\"gx\":3,\"gy\":3,\"config\":{\"extra\":1.5}},{\"id\":\"v_grabber\",\"name\":\"Grabber\",\"cost\":10,\"requires\":null,\"gx\":5,\"gy\":0,\"config\":{\"extra\":1}},{\"id\":\"v_nacho_tong\",\"name\":\"Nacho Tong\",\"cost\":10,\"requires\":\"v_grabber\",\"gx\":5,\"gy\":1,\"config\":{\"extra\":1}},{\"id\":\"v_wasteful\",\"name\":\"Wasteful\",\"cost\":10,\"requires\":null,\"gx\":6,\"gy\":0,\"config\":{\"extra\":1}},{\"id\":\"v_recyclomancy\",\"name\":\"Recyclomancy\",\"cost\":10,\"requires\":\"v_wasteful\",\"gx\":6,\"gy\":1,\"config\":{\"extra\":1}},{\"id\":\"v_tarot_merchant\",\"name\":\"Tarot Merchant\",\"cost\":10,\"requires\":null,\"gx\":1,\"gy\":0,\"config\":{\"extra\":\"9.6/4\",\"extra_disp\":2}},{\"id\":\"v_tarot_tycoon\",\"name\":\"Tarot Tycoon\",\"cost\":10,\"requires\":\"v_tarot_merchant\",\"gx\":1,\"gy\":1,\"config\":{\"extra\":\"32/4\",\"extra_disp\":4}},{\"id\":\"v_planet_merchant\",\"name\":\"Planet Merchant\",\"cost\":10,\"requires\":null,\"gx\":2,\"gy\":0,\"config\":{\"extra\":\"9.6/4\",\"extra_disp\":2}},{\"id\":\"v_planet_tycoon\",\"name\":\"Planet Tycoon\",\"cost\":10,\"requires\":\"v_planet_merchant\",\"gx\":2,\"gy\":1,\"config\":{\"extra\":\"32/4\",\"extra_disp\":4}},{\"id\":\"v_seed_money\",\"name\":\"Seed Money\",\"cost\":10,\"requires\":null,\"gx\":1,\"gy\":2,\"config\":{\"extra\":50}},{\"id\":\"v_money_tree\",\"name\":\"Money Tree\",\"cost\":10,\"requires\":\"v_seed_money\",\"gx\":1,\"gy\":3,\"config\":{\"extra\":100}},{\"id\":\"v_blank\",\"name\":\"Blank\",\"cost\":10,\"requires\":null,\"gx\":7,\"gy\":0,\"config\":{\"extra\":5}},{\"id\":\"v_antimatter\",\"name\":\"Antimatter\",\"cost\":10,\"requires\":\"v_blank\",\"gx\":7,\"gy\":1,\"config\":{\"extra\":15}},{\"id\":\"v_magic_trick\",\"name\":\"Magic Trick\",\"cost\":10,\"requires\":null,\"gx\":4,\"gy\":2,\"config\":{\"extra\":4}},{\"id\":\"v_illusion\",\"name\":\"Illusion\",\"cost\":10,\"requires\":\"v_magic_trick\",\"gx\":4,\"gy\":3,\"config\":{\"extra\":4}},{\"id\":\"v_hieroglyph\",\"name\":\"Hieroglyph\",\"cost\":10,\"requires\":null,\"gx\":5,\"gy\":2,\"config\":{\"extra\":1}},{\"id\":\"v_petroglyph\",\"name\":\"Petroglyph\",\"cost\":10,\"requires\":\"v_hieroglyph\",\"gx\":5,\"gy\":3,\"config\":{\"extra\":1}},{\"id\":\"v_directors_cut\",\"name\":\"Director's Cut\",\"cost\":10,\"requires\":null,\"gx\":6,\"gy\":2,\"config\":{\"extra\":10}},{\"id\":\"v_retcon\",\"name\":\"Retcon\",\"cost\":10,\"requires\":\"v_directors_cut\",\"gx\":6,\"gy\":3,\"config\":{\"extra\":10}},{\"id\":\"v_paint_brush\",\"name\":\"Paint Brush\",\"cost\":10,\"requires\":null,\"gx\":7,\"gy\":2,\"config\":{\"extra\":1}},{\"id\":\"v_palette\",\"name\":\"Palette\",\"cost\":10,\"requires\":\"v_paint_brush\",\"gx\":7,\"gy\":3,\"config\":{\"extra\":1}}]");
const BOOSTER_DEFS = JSON.parse("[{\"id\":\"p_arcana_normal_1\",\"name\":\"Arcana Pack\",\"kind\":\"Arcana\",\"weight\":1,\"cost\":4,\"cards\":3,\"choose\":1,\"gx\":0,\"gy\":0},{\"id\":\"p_arcana_normal_2\",\"name\":\"Arcana Pack\",\"kind\":\"Arcana\",\"weight\":1,\"cost\":4,\"cards\":3,\"choose\":1,\"gx\":1,\"gy\":0},{\"id\":\"p_arcana_normal_3\",\"name\":\"Arcana Pack\",\"kind\":\"Arcana\",\"weight\":1,\"cost\":4,\"cards\":3,\"choose\":1,\"gx\":2,\"gy\":0},{\"id\":\"p_arcana_normal_4\",\"name\":\"Arcana Pack\",\"kind\":\"Arcana\",\"weight\":1,\"cost\":4,\"cards\":3,\"choose\":1,\"gx\":3,\"gy\":0},{\"id\":\"p_arcana_jumbo_1\",\"name\":\"Jumbo Arcana Pack\",\"kind\":\"Arcana\",\"weight\":1,\"cost\":6,\"cards\":5,\"choose\":1,\"gx\":0,\"gy\":2},{\"id\":\"p_arcana_jumbo_2\",\"name\":\"Jumbo Arcana Pack\",\"kind\":\"Arcana\",\"weight\":1,\"cost\":6,\"cards\":5,\"choose\":1,\"gx\":1,\"gy\":2},{\"id\":\"p_arcana_mega_1\",\"name\":\"Mega Arcana Pack\",\"kind\":\"Arcana\",\"weight\":0.25,\"cost\":8,\"cards\":5,\"choose\":2,\"gx\":2,\"gy\":2},{\"id\":\"p_arcana_mega_2\",\"name\":\"Mega Arcana Pack\",\"kind\":\"Arcana\",\"weight\":0.25,\"cost\":8,\"cards\":5,\"choose\":2,\"gx\":3,\"gy\":2},{\"id\":\"p_celestial_normal_1\",\"name\":\"Celestial Pack\",\"kind\":\"Celestial\",\"weight\":1,\"cost\":4,\"cards\":3,\"choose\":1,\"gx\":0,\"gy\":1},{\"id\":\"p_celestial_normal_2\",\"name\":\"Celestial Pack\",\"kind\":\"Celestial\",\"weight\":1,\"cost\":4,\"cards\":3,\"choose\":1,\"gx\":1,\"gy\":1},{\"id\":\"p_celestial_normal_3\",\"name\":\"Celestial Pack\",\"kind\":\"Celestial\",\"weight\":1,\"cost\":4,\"cards\":3,\"choose\":1,\"gx\":2,\"gy\":1},{\"id\":\"p_celestial_normal_4\",\"name\":\"Celestial Pack\",\"kind\":\"Celestial\",\"weight\":1,\"cost\":4,\"cards\":3,\"choose\":1,\"gx\":3,\"gy\":1},{\"id\":\"p_celestial_jumbo_1\",\"name\":\"Jumbo Celestial Pack\",\"kind\":\"Celestial\",\"weight\":1,\"cost\":6,\"cards\":5,\"choose\":1,\"gx\":0,\"gy\":3},{\"id\":\"p_celestial_jumbo_2\",\"name\":\"Jumbo Celestial Pack\",\"kind\":\"Celestial\",\"weight\":1,\"cost\":6,\"cards\":5,\"choose\":1,\"gx\":1,\"gy\":3},{\"id\":\"p_celestial_mega_1\",\"name\":\"Mega Celestial Pack\",\"kind\":\"Celestial\",\"weight\":0.25,\"cost\":8,\"cards\":5,\"choose\":2,\"gx\":2,\"gy\":3},{\"id\":\"p_celestial_mega_2\",\"name\":\"Mega Celestial Pack\",\"kind\":\"Celestial\",\"weight\":0.25,\"cost\":8,\"cards\":5,\"choose\":2,\"gx\":3,\"gy\":3},{\"id\":\"p_standard_normal_1\",\"name\":\"Standard Pack\",\"kind\":\"Standard\",\"weight\":1,\"cost\":4,\"cards\":3,\"choose\":1,\"gx\":0,\"gy\":6},{\"id\":\"p_standard_normal_2\",\"name\":\"Standard Pack\",\"kind\":\"Standard\",\"weight\":1,\"cost\":4,\"cards\":3,\"choose\":1,\"gx\":1,\"gy\":6},{\"id\":\"p_standard_normal_3\",\"name\":\"Standard Pack\",\"kind\":\"Standard\",\"weight\":1,\"cost\":4,\"cards\":3,\"choose\":1,\"gx\":2,\"gy\":6},{\"id\":\"p_standard_normal_4\",\"name\":\"Standard Pack\",\"kind\":\"Standard\",\"weight\":1,\"cost\":4,\"cards\":3,\"choose\":1,\"gx\":3,\"gy\":6},{\"id\":\"p_standard_jumbo_1\",\"name\":\"Jumbo Standard Pack\",\"kind\":\"Standard\",\"weight\":1,\"cost\":6,\"cards\":5,\"choose\":1,\"gx\":0,\"gy\":7},{\"id\":\"p_standard_jumbo_2\",\"name\":\"Jumbo Standard Pack\",\"kind\":\"Standard\",\"weight\":1,\"cost\":6,\"cards\":5,\"choose\":1,\"gx\":1,\"gy\":7},{\"id\":\"p_standard_mega_1\",\"name\":\"Mega Standard Pack\",\"kind\":\"Standard\",\"weight\":0.25,\"cost\":8,\"cards\":5,\"choose\":2,\"gx\":2,\"gy\":7},{\"id\":\"p_standard_mega_2\",\"name\":\"Mega Standard Pack\",\"kind\":\"Standard\",\"weight\":0.25,\"cost\":8,\"cards\":5,\"choose\":2,\"gx\":3,\"gy\":7},{\"id\":\"p_buffoon_normal_1\",\"name\":\"Buffoon Pack\",\"kind\":\"Buffoon\",\"weight\":0.6,\"cost\":4,\"cards\":2,\"choose\":1,\"gx\":0,\"gy\":8},{\"id\":\"p_buffoon_normal_2\",\"name\":\"Buffoon Pack\",\"kind\":\"Buffoon\",\"weight\":0.6,\"cost\":4,\"cards\":2,\"choose\":1,\"gx\":1,\"gy\":8},{\"id\":\"p_buffoon_jumbo_1\",\"name\":\"Jumbo Buffoon Pack\",\"kind\":\"Buffoon\",\"weight\":0.6,\"cost\":6,\"cards\":4,\"choose\":1,\"gx\":2,\"gy\":8},{\"id\":\"p_buffoon_mega_1\",\"name\":\"Mega Buffoon Pack\",\"kind\":\"Buffoon\",\"weight\":0.15,\"cost\":8,\"cards\":4,\"choose\":2,\"gx\":3,\"gy\":8},{\"id\":\"p_spectral_normal_1\",\"name\":\"Spectral Pack\",\"kind\":\"Spectral\",\"weight\":0.3,\"cost\":4,\"cards\":2,\"choose\":1,\"gx\":0,\"gy\":4},{\"id\":\"p_spectral_normal_2\",\"name\":\"Spectral Pack\",\"kind\":\"Spectral\",\"weight\":0.3,\"cost\":4,\"cards\":2,\"choose\":1,\"gx\":1,\"gy\":4},{\"id\":\"p_spectral_jumbo_1\",\"name\":\"Jumbo Spectral Pack\",\"kind\":\"Spectral\",\"weight\":0.3,\"cost\":6,\"cards\":4,\"choose\":1,\"gx\":2,\"gy\":4},{\"id\":\"p_spectral_mega_1\",\"name\":\"Mega Spectral Pack\",\"kind\":\"Spectral\",\"weight\":0.07,\"cost\":8,\"cards\":4,\"choose\":2,\"gx\":3,\"gy\":4}]");
const TAG_DEFS = JSON.parse("[{\"id\":\"tag_uncommon\",\"name\":\"Uncommon Tag\",\"minAnte\":1,\"requires\":null,\"gx\":0,\"gy\":0},{\"id\":\"tag_rare\",\"name\":\"Rare Tag\",\"minAnte\":1,\"requires\":\"j_blueprint\",\"gx\":1,\"gy\":0},{\"id\":\"tag_negative\",\"name\":\"Negative Tag\",\"minAnte\":2,\"requires\":\"e_negative\",\"gx\":2,\"gy\":0},{\"id\":\"tag_foil\",\"name\":\"Foil Tag\",\"minAnte\":1,\"requires\":\"e_foil\",\"gx\":3,\"gy\":0},{\"id\":\"tag_holo\",\"name\":\"Holographic Tag\",\"minAnte\":1,\"requires\":\"e_holo\",\"gx\":0,\"gy\":1},{\"id\":\"tag_polychrome\",\"name\":\"Polychrome Tag\",\"minAnte\":1,\"requires\":\"e_polychrome\",\"gx\":1,\"gy\":1},{\"id\":\"tag_investment\",\"name\":\"Investment Tag\",\"minAnte\":1,\"requires\":null,\"gx\":2,\"gy\":1},{\"id\":\"tag_voucher\",\"name\":\"Voucher Tag\",\"minAnte\":1,\"requires\":null,\"gx\":3,\"gy\":1},{\"id\":\"tag_boss\",\"name\":\"Boss Tag\",\"minAnte\":1,\"requires\":null,\"gx\":0,\"gy\":2},{\"id\":\"tag_standard\",\"name\":\"Standard Tag\",\"minAnte\":2,\"requires\":null,\"gx\":1,\"gy\":2},{\"id\":\"tag_charm\",\"name\":\"Charm Tag\",\"minAnte\":1,\"requires\":null,\"gx\":2,\"gy\":2},{\"id\":\"tag_meteor\",\"name\":\"Meteor Tag\",\"minAnte\":2,\"requires\":null,\"gx\":3,\"gy\":2},{\"id\":\"tag_buffoon\",\"name\":\"Buffoon Tag\",\"minAnte\":2,\"requires\":null,\"gx\":4,\"gy\":2},{\"id\":\"tag_handy\",\"name\":\"Handy Tag\",\"minAnte\":2,\"requires\":null,\"gx\":1,\"gy\":3},{\"id\":\"tag_garbage\",\"name\":\"Garbage Tag\",\"minAnte\":2,\"requires\":null,\"gx\":2,\"gy\":3},{\"id\":\"tag_ethereal\",\"name\":\"Ethereal Tag\",\"minAnte\":2,\"requires\":null,\"gx\":3,\"gy\":3},{\"id\":\"tag_coupon\",\"name\":\"Coupon Tag\",\"minAnte\":1,\"requires\":null,\"gx\":4,\"gy\":0},{\"id\":\"tag_double\",\"name\":\"Double Tag\",\"minAnte\":1,\"requires\":null,\"gx\":5,\"gy\":0},{\"id\":\"tag_juggle\",\"name\":\"Juggle Tag\",\"minAnte\":1,\"requires\":null,\"gx\":5,\"gy\":1},{\"id\":\"tag_d_six\",\"name\":\"D6 Tag\",\"minAnte\":1,\"requires\":null,\"gx\":5,\"gy\":3},{\"id\":\"tag_top_up\",\"name\":\"Top-up Tag\",\"minAnte\":2,\"requires\":null,\"gx\":4,\"gy\":1},{\"id\":\"tag_skip\",\"name\":\"Skip Tag\",\"minAnte\":1,\"requires\":null,\"gx\":0,\"gy\":3},{\"id\":\"tag_orbital\",\"name\":\"Orbital Tag\",\"minAnte\":2,\"requires\":null,\"gx\":5,\"gy\":2},{\"id\":\"tag_economy\",\"name\":\"Economy Tag\",\"minAnte\":1,\"requires\":null,\"gx\":4,\"gy\":3}]");
const BLIND_DEFS = JSON.parse("[{\"id\":\"bl_small\",\"name\":\"Small Blind\",\"dollars\":3,\"mult\":1,\"bossMin\":0,\"showdown\":false,\"isBoss\":false,\"debuff\":null,\"gx\":0,\"gy\":0},{\"id\":\"bl_big\",\"name\":\"Big Blind\",\"dollars\":4,\"mult\":1.5,\"bossMin\":0,\"showdown\":false,\"isBoss\":false,\"debuff\":null,\"gx\":1,\"gy\":0},{\"id\":\"bl_ox\",\"name\":\"The Ox\",\"dollars\":5,\"mult\":2,\"bossMin\":6,\"showdown\":false,\"isBoss\":true,\"debuff\":null,\"gx\":2,\"gy\":0},{\"id\":\"bl_hook\",\"name\":\"The Hook\",\"dollars\":5,\"mult\":2,\"bossMin\":1,\"showdown\":false,\"isBoss\":true,\"debuff\":null,\"gx\":7,\"gy\":0},{\"id\":\"bl_mouth\",\"name\":\"The Mouth\",\"dollars\":5,\"mult\":2,\"bossMin\":2,\"showdown\":false,\"isBoss\":true,\"debuff\":null,\"gx\":2,\"gy\":2},{\"id\":\"bl_fish\",\"name\":\"The Fish\",\"dollars\":5,\"mult\":2,\"bossMin\":2,\"showdown\":false,\"isBoss\":true,\"debuff\":null,\"gx\":5,\"gy\":0},{\"id\":\"bl_club\",\"name\":\"The Club\",\"dollars\":5,\"mult\":2,\"bossMin\":1,\"showdown\":false,\"isBoss\":true,\"debuff\":{\"suit\":\"Clubs\"},\"gx\":4,\"gy\":0},{\"id\":\"bl_manacle\",\"name\":\"The Manacle\",\"dollars\":5,\"mult\":2,\"bossMin\":1,\"showdown\":false,\"isBoss\":true,\"debuff\":null,\"gx\":0,\"gy\":1},{\"id\":\"bl_tooth\",\"name\":\"The Tooth\",\"dollars\":5,\"mult\":2,\"bossMin\":3,\"showdown\":false,\"isBoss\":true,\"debuff\":null,\"gx\":6,\"gy\":2},{\"id\":\"bl_wall\",\"name\":\"The Wall\",\"dollars\":5,\"mult\":4,\"bossMin\":2,\"showdown\":false,\"isBoss\":true,\"debuff\":null,\"gx\":1,\"gy\":1},{\"id\":\"bl_house\",\"name\":\"The House\",\"dollars\":5,\"mult\":2,\"bossMin\":2,\"showdown\":false,\"isBoss\":true,\"debuff\":null,\"gx\":3,\"gy\":0},{\"id\":\"bl_mark\",\"name\":\"The Mark\",\"dollars\":5,\"mult\":2,\"bossMin\":2,\"showdown\":false,\"isBoss\":true,\"debuff\":null,\"gx\":7,\"gy\":2},{\"id\":\"bl_final_bell\",\"name\":\"Cerulean Bell\",\"dollars\":8,\"mult\":2,\"bossMin\":10,\"showdown\":true,\"isBoss\":true,\"debuff\":null,\"gx\":2,\"gy\":3},{\"id\":\"bl_wheel\",\"name\":\"The Wheel\",\"dollars\":5,\"mult\":2,\"bossMin\":2,\"showdown\":false,\"isBoss\":true,\"debuff\":null,\"gx\":2,\"gy\":1},{\"id\":\"bl_arm\",\"name\":\"The Arm\",\"dollars\":5,\"mult\":2,\"bossMin\":2,\"showdown\":false,\"isBoss\":true,\"debuff\":null,\"gx\":3,\"gy\":1},{\"id\":\"bl_psychic\",\"name\":\"The Psychic\",\"dollars\":5,\"mult\":2,\"bossMin\":1,\"showdown\":false,\"isBoss\":true,\"debuff\":{\"minCards\":5},\"gx\":4,\"gy\":1},{\"id\":\"bl_goad\",\"name\":\"The Goad\",\"dollars\":5,\"mult\":2,\"bossMin\":1,\"showdown\":false,\"isBoss\":true,\"debuff\":{\"suit\":\"Spades\"},\"gx\":5,\"gy\":1},{\"id\":\"bl_water\",\"name\":\"The Water\",\"dollars\":5,\"mult\":2,\"bossMin\":2,\"showdown\":false,\"isBoss\":true,\"debuff\":null,\"gx\":6,\"gy\":1},{\"id\":\"bl_eye\",\"name\":\"The Eye\",\"dollars\":5,\"mult\":2,\"bossMin\":3,\"showdown\":false,\"isBoss\":true,\"debuff\":null,\"gx\":1,\"gy\":2},{\"id\":\"bl_plant\",\"name\":\"The Plant\",\"dollars\":5,\"mult\":2,\"bossMin\":4,\"showdown\":false,\"isBoss\":true,\"debuff\":{\"face\":true},\"gx\":3,\"gy\":2},{\"id\":\"bl_needle\",\"name\":\"The Needle\",\"dollars\":5,\"mult\":1,\"bossMin\":2,\"showdown\":false,\"isBoss\":true,\"debuff\":null,\"gx\":4,\"gy\":2},{\"id\":\"bl_head\",\"name\":\"The Head\",\"dollars\":5,\"mult\":2,\"bossMin\":1,\"showdown\":false,\"isBoss\":true,\"debuff\":{\"suit\":\"Hearts\"},\"gx\":5,\"gy\":2},{\"id\":\"bl_final_leaf\",\"name\":\"Verdant Leaf\",\"dollars\":8,\"mult\":2,\"bossMin\":10,\"showdown\":true,\"isBoss\":true,\"debuff\":null,\"gx\":4,\"gy\":3},{\"id\":\"bl_final_vessel\",\"name\":\"Violet Vessel\",\"dollars\":8,\"mult\":6,\"bossMin\":10,\"showdown\":true,\"isBoss\":true,\"debuff\":null,\"gx\":5,\"gy\":3},{\"id\":\"bl_window\",\"name\":\"The Window\",\"dollars\":5,\"mult\":2,\"bossMin\":1,\"showdown\":false,\"isBoss\":true,\"debuff\":{\"suit\":\"Diamonds\"},\"gx\":6,\"gy\":0},{\"id\":\"bl_serpent\",\"name\":\"The Serpent\",\"dollars\":5,\"mult\":2,\"bossMin\":5,\"showdown\":false,\"isBoss\":true,\"debuff\":null,\"gx\":7,\"gy\":1},{\"id\":\"bl_pillar\",\"name\":\"The Pillar\",\"dollars\":5,\"mult\":2,\"bossMin\":1,\"showdown\":false,\"isBoss\":true,\"debuff\":null,\"gx\":0,\"gy\":2},{\"id\":\"bl_flint\",\"name\":\"The Flint\",\"dollars\":5,\"mult\":2,\"bossMin\":2,\"showdown\":false,\"isBoss\":true,\"debuff\":null,\"gx\":0,\"gy\":3},{\"id\":\"bl_final_acorn\",\"name\":\"Amber Acorn\",\"dollars\":8,\"mult\":2,\"bossMin\":10,\"showdown\":true,\"isBoss\":true,\"debuff\":null,\"gx\":3,\"gy\":3},{\"id\":\"bl_final_heart\",\"name\":\"Crimson Heart\",\"dollars\":8,\"mult\":2,\"bossMin\":10,\"showdown\":true,\"isBoss\":true,\"debuff\":null,\"gx\":1,\"gy\":3}]");
const DECK_DEFS = JSON.parse("[{\"id\":\"b_red\",\"name\":\"Red Deck\",\"backGx\":0,\"backGy\":0,\"config\":{\"discards\":1}},{\"id\":\"b_blue\",\"name\":\"Blue Deck\",\"backGx\":0,\"backGy\":2,\"config\":{\"hands\":1}},{\"id\":\"b_yellow\",\"name\":\"Yellow Deck\",\"backGx\":1,\"backGy\":2,\"config\":{\"dollars\":10}},{\"id\":\"b_green\",\"name\":\"Green Deck\",\"backGx\":2,\"backGy\":2,\"config\":{\"extra_hand_bonus\":2,\"extra_discard_bonus\":1,\"no_interest\":true}},{\"id\":\"b_black\",\"name\":\"Black Deck\",\"backGx\":3,\"backGy\":2,\"config\":{\"hands\":-1,\"joker_slot\":1}},{\"id\":\"b_magic\",\"name\":\"Magic Deck\",\"backGx\":0,\"backGy\":3,\"config\":{\"voucher\":\"v_crystal_ball\",\"consumables\":[\"c_fool\",\"c_fool\"]}},{\"id\":\"b_nebula\",\"name\":\"Nebula Deck\",\"backGx\":3,\"backGy\":0,\"config\":{\"voucher\":\"v_telescope\",\"consumable_slot\":-1}},{\"id\":\"b_ghost\",\"name\":\"Ghost Deck\",\"backGx\":6,\"backGy\":2,\"config\":{\"spectral_rate\":2,\"consumables\":[\"c_hex\"]}},{\"id\":\"b_abandoned\",\"name\":\"Abandoned Deck\",\"backGx\":3,\"backGy\":3,\"config\":{\"remove_faces\":true}},{\"id\":\"b_checkered\",\"name\":\"Checkered Deck\",\"backGx\":1,\"backGy\":3,\"config\":{\"checkered\":true}},{\"id\":\"b_zodiac\",\"name\":\"Zodiac Deck\",\"backGx\":3,\"backGy\":4,\"config\":{\"vouchers\":[\"v_tarot_merchant\",\"v_planet_merchant\",\"v_overstock_norm\"]}},{\"id\":\"b_painted\",\"name\":\"Painted Deck\",\"backGx\":4,\"backGy\":3,\"config\":{\"hand_size\":2,\"joker_slot\":-1}},{\"id\":\"b_anaglyph\",\"name\":\"Anaglyph Deck\",\"backGx\":2,\"backGy\":4,\"config\":{\"anaglyph\":true}},{\"id\":\"b_plasma\",\"name\":\"Plasma Deck\",\"backGx\":4,\"backGy\":2,\"config\":{\"ante_scaling\":2,\"plasma\":true}},{\"id\":\"b_erratic\",\"name\":\"Erratic Deck\",\"backGx\":2,\"backGy\":3,\"config\":{\"randomize_rank_suit\":true}}]");
const STAKE_DEFS = JSON.parse("[{\"id\":\"stake_white\",\"level\":1,\"name\":\"White Stake\",\"chipGx\":0,\"chipGy\":0},{\"id\":\"stake_red\",\"level\":2,\"name\":\"Red Stake\",\"chipGx\":1,\"chipGy\":0},{\"id\":\"stake_green\",\"level\":3,\"name\":\"Green Stake\",\"chipGx\":2,\"chipGy\":0},{\"id\":\"stake_black\",\"level\":4,\"name\":\"Black Stake\",\"chipGx\":4,\"chipGy\":0},{\"id\":\"stake_blue\",\"level\":5,\"name\":\"Blue Stake\",\"chipGx\":3,\"chipGy\":0},{\"id\":\"stake_purple\",\"level\":6,\"name\":\"Purple Stake\",\"chipGx\":0,\"chipGy\":1},{\"id\":\"stake_orange\",\"level\":7,\"name\":\"Orange Stake\",\"chipGx\":1,\"chipGy\":1},{\"id\":\"stake_gold\",\"level\":8,\"name\":\"Gold Stake\",\"chipGx\":2,\"chipGy\":1}]");
const JOKER_BY_ID = Object.create(null);
for (let i = 0; i < JOKER_DEFS.length; i++) JOKER_BY_ID[JOKER_DEFS[i].id] = JOKER_DEFS[i];
const CONSUMABLE_BY_ID = Object.create(null);
for (let i = 0; i < TAROT_DEFS.length; i++) CONSUMABLE_BY_ID[TAROT_DEFS[i].id] = TAROT_DEFS[i];
for (let i = 0; i < PLANET_DEFS.length; i++) CONSUMABLE_BY_ID[PLANET_DEFS[i].id] = PLANET_DEFS[i];
for (let i = 0; i < SPECTRAL_DEFS.length; i++) CONSUMABLE_BY_ID[SPECTRAL_DEFS[i].id] = SPECTRAL_DEFS[i];
const VOUCHER_BY_ID = Object.create(null);
for (let i = 0; i < VOUCHER_DEFS.length; i++) VOUCHER_BY_ID[VOUCHER_DEFS[i].id] = VOUCHER_DEFS[i];
const BOOSTER_BY_ID = Object.create(null);
for (let i = 0; i < BOOSTER_DEFS.length; i++) BOOSTER_BY_ID[BOOSTER_DEFS[i].id] = BOOSTER_DEFS[i];
const TAG_BY_ID = Object.create(null);
for (let i = 0; i < TAG_DEFS.length; i++) TAG_BY_ID[TAG_DEFS[i].id] = TAG_DEFS[i];
const BLIND_BY_ID = Object.create(null);
for (let i = 0; i < BLIND_DEFS.length; i++) BLIND_BY_ID[BLIND_DEFS[i].id] = BLIND_DEFS[i];
const DECK_BY_ID = Object.create(null);
for (let i = 0; i < DECK_DEFS.length; i++) DECK_BY_ID[DECK_DEFS[i].id] = DECK_DEFS[i];
DECK_BY_ID["b_challenge"] = { id: "b_challenge", name: "Challenge Deck", backGx: 0, backGy: 4, config: {} };

// ---- src/engine/cards.js ----
const SUITS = ["Spades", "Hearts", "Clubs", "Diamonds"];
const SUIT_ROW = {
    Hearts: 0,
    Clubs: 1,
    Diamonds: 2,
    Spades: 3,
};
const SUIT_NOMINAL = {
    Diamonds: 0.01,
    Clubs: 0.02,
    Hearts: 0.03,
    Spades: 0.04,
};
const SUIT_NOMINAL_ORIG = {
    Diamonds: 0.001,
    Clubs: 0.002,
    Hearts: 0.003,
    Spades: 0.004,
};
const SUIT_KEY = {
    Spades: "S",
    Hearts: "H",
    Clubs: "C",
    Diamonds: "D",
};
const RANKS_INFO = [
    { id: 2, value: "2", label: "2", nominal: 2, faceNominal: 0.0, col: 0, isFace: false, key: "2" },
    { id: 3, value: "3", label: "3", nominal: 3, faceNominal: 0.0, col: 1, isFace: false, key: "3" },
    { id: 4, value: "4", label: "4", nominal: 4, faceNominal: 0.0, col: 2, isFace: false, key: "4" },
    { id: 5, value: "5", label: "5", nominal: 5, faceNominal: 0.0, col: 3, isFace: false, key: "5" },
    { id: 6, value: "6", label: "6", nominal: 6, faceNominal: 0.0, col: 4, isFace: false, key: "6" },
    { id: 7, value: "7", label: "7", nominal: 7, faceNominal: 0.0, col: 5, isFace: false, key: "7" },
    { id: 8, value: "8", label: "8", nominal: 8, faceNominal: 0.0, col: 6, isFace: false, key: "8" },
    { id: 9, value: "9", label: "9", nominal: 9, faceNominal: 0.0, col: 7, isFace: false, key: "9" },
    { id: 10, value: "10", label: "10", nominal: 10, faceNominal: 0.0, col: 8, isFace: false, key: "T" },
    { id: 11, value: "Jack", label: "J", nominal: 10, faceNominal: 0.1, col: 9, isFace: true, key: "J" },
    { id: 12, value: "Queen", label: "Q", nominal: 10, faceNominal: 0.2, col: 10, isFace: true, key: "Q" },
    { id: 13, value: "King", label: "K", nominal: 10, faceNominal: 0.3, col: 11, isFace: true, key: "K" },
    { id: 14, value: "Ace", label: "A", nominal: 11, faceNominal: 0.4, col: 12, isFace: false, key: "A" },
];
const RANK_BY_ID = Object.create(null);
for (let i = 0; i < RANKS_INFO.length; i++) {
    RANK_BY_ID[RANKS_INFO[i].id] = RANKS_INFO[i];
}
function cardFrontFromIndex(idx) {
    const SUITS_PROTO = ["Clubs", "Diamonds", "Hearts", "Spades"];
    const RANKS_PROTO = [2, 3, 4, 5, 6, 7, 8, 9, 14, 11, 13, 12, 10];
    return {
        suit: SUITS_PROTO[Math.floor(idx / 13)],
        rank: RANKS_PROTO[idx % 13],
    };
}
function makeCard(rankId, suit, sortId, opts) {
    const o = opts || {};
    const r = RANK_BY_ID[rankId];
    return {
        uid: sortId,
        sortId: sortId,
        rank: rankId,
        value: r.value,
        label: r.label,
        nominal: r.nominal,
        faceNominal: r.faceNominal,
        col: r.col,
        isFace: r.isFace,
        suit: suit,
        origSuit: o.origSuit || null,
        row: SUIT_ROW[suit],
        enhancement: o.enhancement || null, // m_bonus, m_mult, m_wild, m_glass, m_steel, m_stone, m_gold, m_lucky
        edition: o.edition || null, // foil, holo, polychrome
        seal: o.seal || null, // Gold, Red, Blue, Purple
        permaBonus: o.permaBonus || 0,
        debuff: false,
        faceDown: false,
        forcedSelection: false,
        playedThisAnte: false,
        selected: false,
        animY: 0,
        popScale: 0,
    };
}
function cloneCardFreshCopy(card, newSortId) {
    const copy = makeCard(card.rank, card.suit, newSortId, {
        origSuit: null,
        enhancement: card.enhancement,
        edition: card.edition,
        seal: card.seal,
        permaBonus: card.permaBonus,
    });
    return copy;
}
function changeCardSuit(card, newSuit) {
    if (!card.origSuit) {
        card.origSuit = card.suit;
    }
    card.suit = newSuit;
    card.row = SUIT_ROW[newSuit];
}
function changeCardRank(card, newRankId) {
    const r = RANK_BY_ID[newRankId];
    card.rank = r.id;
    card.value = r.value;
    card.label = r.label;
    card.nominal = r.nominal;
    card.faceNominal = r.faceNominal;
    card.col = r.col;
    card.isFace = r.isFace;
}
function isSmearedMatch(suitA, suitB) {
    const redA = suitA === "Hearts" || suitA === "Diamonds";
    const redB = suitB === "Hearts" || suitB === "Diamonds";
    return redA === redB;
}
function cardIsSuitFlush(card, targetSuit, smeared) {
    if (card.enhancement === "m_stone") return false;
    if (card.enhancement === "m_wild" && !card.debuff) return true;
    return (smeared && isSmearedMatch(card.suit, targetSuit)) || card.suit === targetSuit;
}
function cardIsSuitNormal(card, targetSuit, smeared) {
    if (card.debuff) return false;
    if (card.enhancement === "m_stone") return false;
    if (card.enhancement === "m_wild") return true;
    return (smeared && isSmearedMatch(card.suit, targetSuit)) || card.suit === targetSuit;
}
function cardIsSuitBypassDebuff(card, targetSuit, smeared) {
    if (card.enhancement === "m_stone") return false;
    if (card.enhancement === "m_wild") return true;
    return (smeared && isSmearedMatch(card.suit, targetSuit)) || card.suit === targetSuit;
}
function cardIsFaceFromBoss(card, pareidolia) {
    return (card.enhancement !== "m_stone" && card.isFace) || !!pareidolia;
}
function cardIsFaceNormal(card, pareidolia) {
    if (card.debuff) return false;
    return (card.enhancement !== "m_stone" && card.isFace) || !!pareidolia;
}
function cardChipBonus(card) {
    if (card.debuff) return 0;
    let base = card.nominal;
    if (card.enhancement === "m_stone") base = 50;
    else if (card.enhancement === "m_bonus") base += 30;
    return base + (card.permaBonus || 0);
}
function cardGetNominal(card, suitMod) {
    let mult = suitMod ? 1000.0 : 1.0;
    if (card.enhancement === "m_stone") mult = -1000.0;
    const orig = card.origSuit || card.suit;
    return card.nominal + SUIT_NOMINAL[card.suit] * mult + SUIT_NOMINAL_ORIG[orig] * 0.0001 * mult + card.faceNominal;
}
function sortCards(cards, mode) {
    const suitMod = mode === "suit";
    cards.sort((a, b) => {
        const na = cardGetNominal(a, suitMod);
        const nb = cardGetNominal(b, suitMod);
        if (nb !== na) return nb - na;
        return a.sortId - b.sortId;
    });
}
const HAND_LIST = [
    "Flush Five",
    "Flush House",
    "Five of a Kind",
    "Straight Flush",
    "Four of a Kind",
    "Full House",
    "Flush",
    "Straight",
    "Three of a Kind",
    "Two Pair",
    "Pair",
    "High Card",
];
const HANDS_PAIRS_ORDER = [
    "Flush House",
    "Full House",
    "Flush",
    "Pair",
    "High Card",
    "Straight Flush",
    "Straight",
    "Two Pair",
    "Flush Five",
    "Five of a Kind",
    "Three of a Kind",
    "Four of a Kind",
];
const HAND_BASE_VALUES = {
    "Flush Five": { chips: 160, mult: 16, lChips: 50, lMult: 3, secret: true },
    "Flush House": { chips: 140, mult: 14, lChips: 40, lMult: 4, secret: true },
    "Five of a Kind": { chips: 120, mult: 12, lChips: 35, lMult: 3, secret: true },
    "Straight Flush": { chips: 100, mult: 8, lChips: 40, lMult: 4, secret: false },
    "Four of a Kind": { chips: 60, mult: 7, lChips: 30, lMult: 3, secret: false },
    "Full House": { chips: 40, mult: 4, lChips: 25, lMult: 2, secret: false },
    Flush: { chips: 35, mult: 4, lChips: 15, lMult: 2, secret: false },
    Straight: { chips: 30, mult: 4, lChips: 30, lMult: 3, secret: false },
    "Three of a Kind": { chips: 30, mult: 3, lChips: 20, lMult: 2, secret: false },
    "Two Pair": { chips: 20, mult: 2, lChips: 20, lMult: 1, secret: false },
    Pair: { chips: 10, mult: 2, lChips: 15, lMult: 1, secret: false },
    "High Card": { chips: 5, mult: 1, lChips: 10, lMult: 1, secret: false },
};
function createHandsTable() {
    const tbl = Object.create(null);
    for (let i = 0; i < HAND_LIST.length; i++) {
        const id = HAND_LIST[i];
        const v = HAND_BASE_VALUES[id];
        tbl[id] = {
            id: id,
            level: 1,
            chips: v.chips,
            mult: v.mult,
            lChips: v.lChips,
            lMult: v.lMult,
            played: 0,
            playedThisRound: 0,
            visible: !v.secret,
        };
    }
    return tbl;
}
function levelUpHand(hands, handId, amount) {
    const row = hands[handId];
    const v = HAND_BASE_VALUES[handId];
    if (!row || !v) return;
    row.level = Math.max(0, row.level + amount);
    row.mult = Math.max(1, v.mult + v.lMult * (row.level - 1));
    row.chips = Math.max(0, v.chips + v.lChips * (row.level - 1));
}
function visibleHandsInPairsOrder(hands) {
    const out = [];
    for (let i = 0; i < HANDS_PAIRS_ORDER.length; i++) {
        const ht = HANDS_PAIRS_ORDER[i];
        if (hands[ht] && hands[ht].visible) out.push(ht);
    }
    return out;
}
function mostPlayedPokerHand(hands) {
    let best = "High Card";
    let bestPlayed = -1;
    for (let i = 0; i < HANDS_PAIRS_ORDER.length; i++) {
        const ht = HANDS_PAIRS_ORDER[i];
        const played = hands[ht].played;
        if (played >= bestPlayed) {
            bestPlayed = played;
            best = ht;
        }
    }
    return best;
}

// ---- src/engine/stakes.js ----
function getStakeModifiers(stakeLevel) {
    const lv = Math.max(1, Math.min(8, stakeLevel || 1));
    return {
        level: lv,
        noSmallBlindReward: lv >= 2,
        scaling: lv >= 6 ? 3 : lv >= 3 ? 2 : 1,
        eternalsInShop: lv >= 4,
        discardsPenalty: lv >= 5 ? 1 : 0,
        perishablesInShop: lv >= 7,
        rentalsInShop: lv >= 8,
    };
}
const PERISHABLE_ROUNDS = 5;
const RENTAL_RATE = 3;
const BLIND_AMOUNTS = [
    [300, 800, 2000, 5000, 11000, 20000, 35000, 50000],
    [300, 900, 2600, 8000, 20000, 36000, 60000, 100000],
    [300, 1000, 3200, 9000, 25000, 60000, 110000, 200000],
];
function luaFmod(a, b) {
    return a - Math.floor(a / b) * b;
}
function getBlindAmountAt(ante, scaling) {
    const idx = Math.max(1, Math.min(3, scaling || 1)) - 1;
    const amounts = BLIND_AMOUNTS[idx];
    if (ante < 1) return 100;
    if (ante <= 8) return amounts[ante - 1];
    const k = 0.75;
    const a = amounts[7];
    const b = 1.6;
    const c = ante - 8;
    const d = 1.0 + 0.2 * c;
    let amount = Math.floor(a * Math.pow(b + Math.pow(k * c, d), c));
    const mag = Math.pow(10, Math.floor(Math.log10(amount) - 1));
    amount -= luaFmod(amount, mag);
    return amount;
}

// ---- src/engine/decks.js ----
function startingParams(deckKey) {
    const def = DECK_BY_ID[deckKey] || DECK_BY_ID["b_red"];
    const c = def.config || {};
    const p = {
        dollars: 4,
        handSize: 8,
        discards: 3,
        hands: 4,
        rerollCost: 5,
        jokerSlots: 5,
        consumableSlots: 2,
        anteScaling: 1.0,
        noFaces: false,
        erratic: false,
        noInterest: false,
        moneyPerHand: 1,
        moneyPerDiscard: 0,
        spectralRate: 0,
        vouchers: [],
        consumables: [],
        checkered: !!c.checkered,
        anaglyph: !!c.anaglyph,
        plasma: !!c.plasma,
    };
    if (c.hands !== undefined) p.hands += c.hands;
    if (c.dollars !== undefined) p.dollars += c.dollars;
    if (c.remove_faces) p.noFaces = true;
    if (c.spectral_rate !== undefined) p.spectralRate = c.spectral_rate;
    if (c.discards !== undefined) p.discards += c.discards;
    if (c.randomize_rank_suit) p.erratic = true;
    if (c.joker_slot !== undefined) p.jokerSlots += c.joker_slot;
    if (c.hand_size !== undefined) p.handSize += c.hand_size;
    if (c.ante_scaling !== undefined) p.anteScaling = c.ante_scaling;
    if (c.consumable_slot !== undefined) p.consumableSlots += c.consumable_slot;
    if (c.no_interest) p.noInterest = true;
    if (c.extra_hand_bonus !== undefined) p.moneyPerHand = c.extra_hand_bonus;
    if (c.extra_discard_bonus !== undefined) p.moneyPerDiscard = c.extra_discard_bonus;
    if (c.voucher) p.vouchers.push(c.voucher);
    if (c.vouchers) {
        for (let i = 0; i < c.vouchers.length; i++) p.vouchers.push(c.vouchers[i]);
    }
    if (c.consumables) {
        for (let i = 0; i < c.consumables.length; i++) p.consumables.push(c.consumables[i]);
    }
    return p;
}
const SUIT_ORDER = { Clubs: 0, Diamonds: 1, Hearts: 2, Spades: 3 };
const RANK_CHAR_ORDER = { 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 14: 10, 11: 11, 13: 12, 12: 13, 10: 14 };
function buildDeck(params, rng) {
    const protos = [];
    for (let k = 0; k < 52; k++) {
        let front = cardFrontFromIndex(k);
        if (params.erratic) {
            const idx = rng.randomRange("erratic", 1, 52) - 1;
            front = cardFrontFromIndex(idx);
        }
        if (params.noFaces && front.rank >= 11 && front.rank <= 13) {
            continue;
        }
        protos.push(front);
    }
    protos.sort((a, b) => {
        const sa = SUIT_ORDER[a.suit];
        const sb = SUIT_ORDER[b.suit];
        if (sa !== sb) return sa - sb;
        return RANK_CHAR_ORDER[a.rank] - RANK_CHAR_ORDER[b.rank];
    });
    const cards = [];
    for (let i = 0; i < protos.length; i++) {
        const card = makeCard(protos[i].rank, protos[i].suit, i + 1);
        if (params.checkered) {
            if (card.suit === "Clubs") changeCardSuit(card, "Spades");
            else if (card.suit === "Diamonds") changeCardSuit(card, "Hearts");
        }
        cards.push(card);
    }
    return cards;
}

// ---- src/engine/blinds.js ----
const BOSS_DEFS = BLIND_DEFS.filter((b) => b.isBoss);
function getNewBoss(rng, bossesUsed, ante, winAnte, bannedKeys) {
    const w = winAnte || 8;
    const anteClamped = Math.max(1, ante);
    const eligible = [];
    for (let i = 0; i < BOSS_DEFS.length; i++) {
        const b = BOSS_DEFS[i];
        if (bannedKeys && bannedKeys[b.id]) continue;
        let ok = false;
        if (!b.showdown) {
            ok = b.bossMin <= anteClamped && (anteClamped % w !== 0 || ante < 2);
        } else {
            ok = ante % w === 0 && ante >= 2;
        }
        if (ok) eligible.push(b.id);
    }
    let minUse = 1e9;
    for (let i = 0; i < eligible.length; i++) {
        const u = bossesUsed[eligible[i]] || 0;
        if (u < minUse) minUse = u;
    }
    const filtered = eligible.filter((k) => (bossesUsed[k] || 0) <= minUse);
    filtered.sort();
    const idx = rng.randomRange("boss", 1, filtered.length) - 1;
    const chosen = filtered[idx];
    bossesUsed[chosen] = (bossesUsed[chosen] || 0) + 1;
    return chosen;
}
function getBlindChipsRequirement(blindProto, ante, stakeScaling, anteScaling) {
    return getBlindAmountAt(ante, stakeScaling) * blindProto.mult * (anteScaling || 1.0);
}
function createActiveBlind(blindId, ante, stakeScaling, anteScaling) {
    const proto = BLIND_BY_ID[blindId] || BLIND_BY_ID["bl_small"];
    return {
        id: proto.id,
        proto: proto,
        chips: getBlindChipsRequirement(proto, ante, stakeScaling, anteScaling),
        disabled: false,
        triggered: false,
        prepped: proto.id !== "bl_fish",
        eyeHands: Object.create(null),
        onlyHand: null,
        discardsSub: 0,
        handsSub: 0,
    };
}
function modifyHandForBlind(blind, mult, handChips) {
    if (!blind || blind.disabled) return { mult, handChips, modded: false };
    if (blind.id === "bl_flint") {
        blind.triggered = true;
        return {
            mult: Math.max(1, Math.floor(mult * 0.5 + 0.5)),
            handChips: Math.max(0, Math.floor(handChips * 0.5 + 0.5)),
            modded: true,
        };
    }
    return { mult, handChips, modded: false };
}
function debuffHandForBlind(blind, playedCount, handType, handsTable, dollarsRef, mostPlayed) {
    if (!blind || blind.disabled) return false;
    blind.triggered = false;
    const deb = blind.proto.debuff;
    if (deb && deb.minCards && playedCount < deb.minCards) {
        blind.triggered = true;
        return true;
    }
    if (blind.id === "bl_eye") {
        if (blind.eyeHands[handType]) {
            blind.triggered = true;
            return true;
        }
        blind.eyeHands[handType] = true;
    }
    if (blind.id === "bl_mouth") {
        if (blind.onlyHand && blind.onlyHand !== handType) {
            blind.triggered = true;
            return true;
        }
        blind.onlyHand = handType;
    }
    if (blind.id === "bl_arm") {
        blind.triggered = false;
        if (handsTable[handType] && handsTable[handType].level > 1) {
            blind.triggered = true;
            levelUpHand(handsTable, handType, -1);
        }
    }
    if (blind.id === "bl_ox") {
        blind.triggered = false;
        if (handType === mostPlayed) {
            blind.triggered = true;
            dollarsRef.value = 0;
        }
    }
    return false;
}
function isCardDebuffedByBlind(blind, card, pareidolia, smeared) {
    if (!blind || blind.disabled) return false;
    const deb = blind.proto.debuff;
    if (deb) {
        if (deb.suit && cardIsSuitBypassDebuff(card, deb.suit, smeared)) return true;
        if (deb.face && cardIsFaceFromBoss(card, pareidolia)) return true;
    }
    if (blind.id === "bl_pillar" && card.playedThisAnte) return true;
    if (blind.id === "bl_final_leaf") return true;
    return false;
}
function stayFlippedByBlind(blind, rng, card, handsPlayedRound, discardsUsedRound, probNormal, pareidolia) {
    if (!blind || blind.disabled) return false;
    if (blind.id === "bl_wheel" && rng.random("wheel") < probNormal / 7.0) return true;
    if (blind.id === "bl_house" && handsPlayedRound === 0 && discardsUsedRound === 0) return true;
    if (blind.id === "bl_mark" && cardIsFaceFromBoss(card, pareidolia)) return true;
    if (blind.id === "bl_fish" && blind.prepped) return true;
    return false;
}
function disableActiveBlind(blind) {
    if (!blind) return;
    blind.disabled = true;
    if (blind.id === "bl_wall") {
        blind.chips /= 2.0;
    } else if (blind.id === "bl_final_vessel") {
        blind.chips /= 3.0;
    }
}

// ---- src/engine/handeval.js ----
function getCardEvalId(card) {
    if (card.enhancement === "m_stone") return null;
    return card.rank;
}
function getXSame(num, hand) {
    const vals = [];
    for (let i = 0; i <= 14; i++) vals.push([]);
    for (let i = hand.length - 1; i >= 0; i--) {
        const idI = getCardEvalId(hand[i]);
        if (idI === null) continue;
        const curr = [i];
        for (let j = 0; j < hand.length; j++) {
            if (i !== j && getCardEvalId(hand[j]) === idI) {
                curr.push(j);
            }
        }
        if (curr.length === num) {
            vals[idI] = curr;
        }
    }
    const ret = [];
    for (let i = vals.length - 1; i >= 1; i--) {
        if (vals[i].length > 0) {
            ret.push(vals[i]);
        }
    }
    return ret;
}
function getFlush(hand, mods) {
    const fourFingers = !!(mods && mods.fourFingers);
    const smeared = !!(mods && mods.smeared);
    const need = 5 - (fourFingers ? 1 : 0);
    if (hand.length > 5 || hand.length < need) return [];
    for (let s = 0; s < SUITS.length; s++) {
        const suit = SUITS[s];
        const t = [];
        for (let i = 0; i < hand.length; i++) {
            if (cardIsSuitFlush(hand[i], suit, smeared)) {
                t.push(i);
            }
        }
        if (t.length >= need) return [t];
    }
    return [];
}
function getStraight(hand, mods) {
    const fourFingers = !!(mods && mods.fourFingers);
    const canSkip = !!(mods && mods.shortcut);
    const need = 5 - (fourFingers ? 1 : 0);
    if (hand.length > 5 || hand.length < need) return [];
    const ids = [];
    for (let i = 0; i <= 14; i++) ids.push([]);
    for (let i = 0; i < hand.length; i++) {
        const id = getCardEvalId(hand[i]);
        if (id !== null && id > 1 && id < 15) {
            ids[id].push(i);
        }
    }
    let t = [];
    let straightLength = 0;
    let straight = false;
    let skippedRank = false;
    for (let j = 1; j <= 14; j++) {
        const probe = j === 1 ? 14 : j;
        if (ids[probe].length > 0) {
            straightLength += 1;
            skippedRank = false;
            for (let k = 0; k < ids[probe].length; k++) {
                t.push(ids[probe][k]);
            }
        } else if (canSkip && !skippedRank && j !== 14) {
            skippedRank = true;
        } else {
            straightLength = 0;
            skippedRank = false;
            if (!straight) t = [];
            if (straight) break;
        }
        if (straightLength >= need) straight = true;
    }
    if (!straight) return [];
    return [t];
}
function getHighest(hand) {
    let highest = -1;
    for (let i = 0; i < hand.length; i++) {
        if (highest < 0) {
            highest = i;
        } else {
            const a = cardGetNominal(hand[i], false);
            const b = cardGetNominal(hand[highest], false);
            if (a > b || (a === b && hand[i].sortId < hand[highest].sortId)) {
                highest = i;
            }
        }
    }
    return highest >= 0 && hand.length > 0 ? [[highest]] : [];
}
function evaluatePokerHand(hand, mods) {
    const five = getXSame(5, hand);
    const four = getXSame(4, hand);
    const three = getXSame(3, hand);
    const two = getXSame(2, hand);
    const flush = getFlush(hand, mods);
    const straight = getStraight(hand, mods);
    const highest = getHighest(hand);
    const results = Object.create(null);
    for (let i = 0; i < HAND_LIST.length; i++) results[HAND_LIST[i]] = [];
    let top = null;
    function setGroup(ht, groups) {
        if (groups.length > 0 && top === null) top = ht;
        results[ht] = groups;
    }
    if (five.length > 0 && flush.length > 0) setGroup("Flush Five", five.slice());
    if (three.length > 0 && two.length > 0 && flush.length > 0) {
        setGroup("Flush House", [three[0].concat(two[0])]);
    }
    if (five.length > 0) setGroup("Five of a Kind", five.slice());
    if (flush.length > 0 && straight.length > 0) {
        const ret = flush[0].slice();
        for (let i = 0; i < straight[0].length; i++) {
            const v = straight[0][i];
            if (ret.indexOf(v) === -1) ret.push(v);
        }
        setGroup("Straight Flush", [ret]);
    }
    if (four.length > 0) setGroup("Four of a Kind", four.slice());
    if (three.length > 0 && two.length > 0) {
        setGroup("Full House", [three[0].concat(two[0])]);
    }
    if (flush.length > 0) setGroup("Flush", flush.slice());
    if (straight.length > 0) setGroup("Straight", straight.slice());
    if (three.length > 0) setGroup("Three of a Kind", three.slice());
    if (two.length === 2 || (three.length === 1 && two.length === 1)) {
        const a = two[0];
        const b = two.length >= 2 ? two[1] : three[0];
        setGroup("Two Pair", [a.concat(b)]);
    }
    if (two.length > 0) setGroup("Pair", two.slice());
    if (highest.length > 0) setGroup("High Card", highest);
    if (results["Five of a Kind"].length > 0) {
        results["Four of a Kind"] = results["Five of a Kind"].slice(0, 4);
    }
    if (results["Four of a Kind"].length > 0) {
        results["Three of a Kind"] = results["Four of a Kind"].slice(0, 3);
    }
    if (results["Three of a Kind"].length > 0) {
        results["Pair"] = results["Three of a Kind"].slice(0, 2);
    }
    return { top, results };
}
function getPokerHandInfo(hand, mods) {
    const pokerHands = evaluatePokerHand(hand, mods);
    for (let i = 0; i < HAND_LIST.length; i++) {
        const ht = HAND_LIST[i];
        if (pokerHands.results[ht].length > 0) {
            return {
                handType: ht,
                scoring: pokerHands.results[ht][0].slice(),
                pokerHands,
            };
        }
    }
    return { handType: "High Card", scoring: [], pokerHands };
}

// ---- src/engine/jokers/common.js ----
function createJokerInstance(jokerId, sortId, opts) {
    const o = opts || {};
    const meta = JOKER_BY_ID[jokerId];
    const state = {
        mult: 0,
        chips: 0,
        xMult: 1.0,
        extra: 0,
        toDoHand: o.toDoHand || "High Card",
    };
    if (jokerId === "j_popcorn") state.mult = 20;
    else if (jokerId === "j_ice_cream") state.chips = 100;
    else if (jokerId === "j_selzer") state.extra = 10;
    else if (jokerId === "j_ramen" || jokerId === "j_duo" || jokerId === "j_tribe") state.xMult = 2.0;
    else if (jokerId === "j_trio" || jokerId === "j_order") state.xMult = 3.0;
    else if (jokerId === "j_family") state.xMult = 4.0;
    else if (jokerId === "j_turtle_bean") state.extra = 5;
    else if (jokerId === "j_rocket") state.extra = 1;
    else if (jokerId === "j_yorick") state.extra = 23;
    else if (jokerId === "j_caino") state.extra = 1.0;
    else if (jokerId === "j_invisible") state.extra = 0;
    return {
        uid: sortId,
        sortId: sortId,
        id: meta.id,
        name: meta.name,
        rarity: meta.rarity,
        cost: meta.cost,
        gx: meta.gx,
        gy: meta.gy,
        edition: o.edition || null, // null | "foil" | "holo" | "polychrome" | "negative"
        eternal: !!o.eternal,
        perishTally: o.perishTally !== undefined ? o.perishTally : null, // null | 0..5
        rental: !!o.rental,
        pinned: !!o.pinned,
        extraValue: o.extraValue || 0,
        debuffed: !!o.debuffed,
        flipped: !!o.flipped,
        handsAtCreate: o.handsAtCreate || 0,
        state: state,
        popScale: 0,
    };
}
function editionExtraCost(edition) {
    if (edition === "holo") return 3;
    if (edition === "foil") return 2;
    if (edition === "polychrome" || edition === "negative") return 5;
    return 0;
}
function itemBuyCost(baseCost, edition, discountPercent, couponed) {
    if (couponed) return 0;
    const raw = ((baseCost + editionExtraCost(edition) + 0.5) * (100 - (discountPercent || 0))) / 100.0;
    return Math.max(1, Math.floor(raw));
}
function itemSellCost(baseCost, edition, discountPercent, extraValue) {
    const cost = itemBuyCost(baseCost, edition, discountPercent, false);
    return Math.max(1, Math.floor(cost / 2)) + (extraValue || 0);
}
function jokerSellCost(j, discountPercent) {
    if (j.rental) return 1 + (j.extraValue || 0);
    return itemSellCost(JOKER_BY_ID[j.id].cost, j.edition, discountPercent, j.extraValue);
}
function editionScoringMods(edition) {
    if (edition === "foil") return { chips: 50, mult: 0, xMult: 0 };
    if (edition === "holo") return { chips: 0, mult: 10, xMult: 0 };
    if (edition === "polychrome") return { chips: 0, mult: 0, xMult: 1.5 };
    return { chips: 0, mult: 0, xMult: 0 };
}
function findJoker(jokers, id) {
    for (let i = 0; i < jokers.length; i++) {
        if (jokers[i].id === id && !jokers[i].debuffed) return true;
    }
    return false;
}
function resolveEffectiveJoker(jokers, startIdx) {
    let idx = startIdx;
    let depth = 0;
    let blueprint = false;
    while (true) {
        const j = jokers[idx];
        if (!j || j.debuffed) return null;
        if (j.id === "j_blueprint") {
            if (idx + 1 >= jokers.length) return null;
            depth++;
            if (depth > jokers.length + 1) return null;
            blueprint = true;
            idx = idx + 1;
        } else if (j.id === "j_brainstorm") {
            if (idx === 0) return null;
            depth++;
            if (depth > jokers.length + 1) return null;
            blueprint = true;
            idx = 0;
        } else {
            return { idx, blueprint };
        }
    }
}
function rollToDoHand(rng, handsTable, oldHand, sortId = null) {
    const pool = [];
    for (let i = 0; i < HANDS_PAIRS_ORDER.length; i++) {
        const ht = HANDS_PAIRS_ORDER[i];
        if (handsTable[ht] && handsTable[ht].visible) pool.push(ht);
    }
    if (pool.length === 0) return "High Card";
    while (true) {
        const idx = rng.randomRange("to_do", 1, pool.length) - 1;
        const pick = pool[idx];
        if (pick !== oldHand || pool.length === 1) {
            if (sortId !== null && rng.picks) {
                return rng.picks.decide({ kind: "todo_create", sort_id: sortId }, pick, pool);
            }
            return pick;
        }
    }
}
const JOKER_TYPED_HAND = {
    j_jolly: "Pair",
    j_sly: "Pair",
    j_duo: "Pair",
    j_zany: "Three of a Kind",
    j_wily: "Three of a Kind",
    j_trio: "Three of a Kind",
    j_mad: "Two Pair",
    j_clever: "Two Pair",
    j_crazy: "Straight",
    j_devious: "Straight",
    j_order: "Straight",
    j_droll: "Flush",
    j_crafty: "Flush",
    j_tribe: "Flush",
    j_family: "Four of a Kind",
};
const JOKER_T_MULT = { j_jolly: 8, j_zany: 12, j_mad: 10, j_crazy: 12, j_droll: 10 };
const JOKER_T_CHIPS = { j_sly: 50, j_wily: 100, j_clever: 80, j_devious: 100, j_crafty: 80 };
const JOKER_SUIT_MULT = {
    j_greedy_joker: "Diamonds",
    j_lusty_joker: "Hearts",
    j_wrathful_joker: "Spades",
    j_gluttenous_joker: "Clubs",
};
function applyPlayingCardsAdded(jokers, count) {
    if (count <= 0) return;
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        if (jokers[res.idx].id === "j_hologram" && !res.blueprint) {
            jokers[res.idx].state.xMult += 0.25 * count;
        }
    }
}
function swashbucklerMult(jokers, ownIdx, discountPercent) {
    let sum = 0;
    for (let i = 0; i < jokers.length; i++) {
        if (i !== ownIdx) sum += jokerSellCost(jokers[i], discountPercent);
    }
    return sum;
}
function getJokerDynamicHint(j, run) {
    if (!j) return "";
    const s = j.state;
    if (j.id === "j_todo_list") return "Hand: " + s.toDoHand;
    if (j.id === "j_stencil" && run) {
        let st = 0;
        for (let i = 0; i < run.jokers.length; i++) if (run.jokers[i].id === "j_stencil") st++;
        const x = Math.max(1, run.jokerSlots - run.jokers.length + st);
        return "X" + x + " Mult";
    }
    if (j.id === "j_throwback" && run) return "X" + (1 + run.skips * 0.25).toFixed(2) + " Mult";
    if (j.id === "j_swashbuckler" && run) {
        const idx = run.jokers.indexOf(j);
        return "+" + swashbucklerMult(run.jokers, idx, run.discountPercent || 0) + " Mult";
    }
    if (j.id === "j_invisible") return Math.floor(s.extra) + "/2 rounds";
    if (j.id === "j_yorick") return Math.floor(s.extra) + " discards left (X" + s.xMult + ")";
    if (j.id === "j_caino") return "X" + s.extra.toFixed(1) + " Mult";
    if (j.id === "j_rocket") return "+$" + Math.floor(s.extra);
    if (j.id === "j_turtle_bean") return "+" + Math.floor(s.extra) + " hand size";
    if (j.id === "j_selzer") return Math.floor(s.extra) + " hands left";
    if (j.id === "j_loyalty_card" && run) {
        const n = (run.handsPlayedTotal || 0) - j.handsAtCreate;
        const rem = (((4 - n) % 6) + 6) % 6;
        return rem === 0 ? "Active next!" : rem + " hands left";
    }
    if (j.id === "j_idol" && run) return run.idolRank + " of " + run.idolSuit;
    if (j.id === "j_mail" && run) return "Rank: " + run.mailCardId;
    if (j.id === "j_ancient" && run && run.ancientSuit) return "Suit: " + run.ancientSuit;
    if (j.id === "j_castle" && run) return "+" + s.chips + " Chips (" + run.castleSuit + ")";
    if (s.xMult > 1.0 && !JOKER_TYPED_HAND[j.id]) return "X" + Number(s.xMult.toFixed(2)) + " Mult";
    if (s.mult > 0) return "+" + s.mult + " Mult";
    if (s.chips > 0) return "+" + s.chips + " Chips";
    return "";
}

// ---- src/engine/jokers/card_hooks.js ----
function runBeforeHandHooks(jokers, ctx, env, out, dollarsRef, rng, levelUpFn, redebuffFn) {
    const pareidolia = findJoker(jokers, "j_pareidolia");
    const smeared = findJoker(jokers, "j_smeared");
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        const j = jokers[res.idx];
        const bp = res.blueprint;
        if (j.id === "j_trousers" && !bp) {
            if (ctx.pokerHands.results["Two Pair"].length > 0 || ctx.pokerHands.results["Full House"].length > 0) {
                j.state.mult += 2;
            }
        } else if (j.id === "j_space") {
            if (rng.random("space") < env.probNormal / 4.0) {
                levelUpFn(ctx.handType, 1);
            }
        } else if (j.id === "j_square" && !bp) {
            if (ctx.fullHand.length === 4) {
                j.state.chips += 4;
            }
        } else if (j.id === "j_runner" && !bp) {
            if (ctx.pokerHands.results["Straight"].length > 0) {
                j.state.chips += 15;
            }
        } else if (j.id === "j_midas_mask" && !bp) {
            for (let k = 0; k < ctx.scoring.length; k++) {
                const si = ctx.scoring[k];
                if (cardIsFaceNormal(ctx.fullHand[si], pareidolia)) {
                    ctx.fullHand[si].enhancement = "m_gold";
                    redebuffFn(si, pareidolia, smeared);
                }
            }
        } else if (j.id === "j_vampire" && !bp) {
            let enhCount = 0;
            for (let k = 0; k < ctx.scoring.length; k++) {
                const si = ctx.scoring[k];
                const c = ctx.fullHand[si];
                if (c.enhancement && !c.debuff) {
                    enhCount++;
                    c.enhancement = null;
                    redebuffFn(si, pareidolia, smeared);
                }
            }
            if (enhCount > 0) {
                j.state.xMult += 0.1 * enhCount;
            }
        } else if (j.id === "j_todo_list") {
            if (ctx.handType === j.state.toDoHand) {
                dollarsRef.value += 4;
                out.dollarBuffer += 4;
            }
        } else if (j.id === "j_dna") {
            if (env.handsPlayedRound === 0 && ctx.fullHand.length === 1) {
                const copy = cloneCardFreshCopy(ctx.fullHand[0], env.sortIdBase + ++out.sortIdsUsed);
                out.playingCardsDelta += 1;
                ctx.held.push(copy);
                applyPlayingCardsAdded(jokers, 1);
            }
        } else if (j.id === "j_ride_the_bus" && !bp) {
            let hasFace = false;
            for (let k = 0; k < ctx.scoring.length; k++) {
                if (cardIsFaceNormal(ctx.fullHand[ctx.scoring[k]], pareidolia)) {
                    hasFace = true;
                    break;
                }
            }
            if (hasFace) j.state.mult = 0;
            else j.state.mult += 1;
        } else if (j.id === "j_obelisk" && !bp) {
            const playedCur = ctx.handsTable[ctx.handType].played;
            let reset = true;
            for (let k = 0; k < HANDS_PAIRS_ORDER.length; k++) {
                const ht = HANDS_PAIRS_ORDER[k];
                if (ht === ctx.handType) continue;
                const row = ctx.handsTable[ht];
                if (row.played >= playedCur && row.visible) reset = false;
            }
            if (reset) {
                if (j.state.xMult > 1.0) j.state.xMult = 1.0;
            } else {
                j.state.xMult += 0.2;
            }
        } else if (j.id === "j_green_joker" && !bp) {
            j.state.mult += 1;
        }
    }
}
function getScoringCardRepetitions(jokers, ctx, card, env) {
    const pareidolia = findJoker(jokers, "j_pareidolia");
    let reps = 0;
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        const j = jokers[res.idx];
        if (j.id === "j_sock_and_buskin") {
            if (cardIsFaceNormal(card, pareidolia)) reps += 1;
        } else if (j.id === "j_hanging_chad") {
            const firstSortId = ctx.scoring.length > 0 ? ctx.fullHand[ctx.scoring[0]].sortId : -1;
            if (firstSortId === card.sortId) reps += 2;
        } else if (j.id === "j_dusk") {
            if (env.handsLeft === 0) reps += 1;
        } else if (j.id === "j_selzer") {
            reps += 1;
        } else if (j.id === "j_hack") {
            if (card.enhancement !== "m_stone" && card.rank >= 2 && card.rank <= 5) reps += 1;
        }
    }
    return reps;
}
function getOnScoringCardEffects(jokers, ctx, card, luckyTrigger, env, out, rng) {
    const pareidolia = findJoker(jokers, "j_pareidolia");
    const smeared = findJoker(jokers, "j_smeared");
    const id = card.enhancement === "m_stone" ? null : card.rank;
    const effs = [];
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        const j = jokers[res.idx];
        const bp = res.blueprint;
        const rootJoker = jokers[i];
        const eff = { joker: rootJoker, chips: 0, mult: 0, xMult: 0, dollars: 0, permaBonus: 0 };
        let triggered = false;
        if (j.id === "j_hiker") {
            eff.permaBonus = 5;
            triggered = true;
        } else if (j.id === "j_lucky_cat" && !bp) {
            if (luckyTrigger) {
                j.state.xMult += 0.25;
                triggered = true;
            }
        } else if (j.id === "j_wee" && !bp) {
            if (id === 2) {
                j.state.chips += 8;
                triggered = true;
            }
        } else if (j.id === "j_idol") {
            if (id === env.idolRank && cardIsSuitNormal(card, env.idolSuit, smeared)) {
                eff.xMult = 2.0;
                triggered = true;
            }
        } else if (j.id === "j_fibonacci") {
            if (id === 2 || id === 3 || id === 5 || id === 8 || id === 14) {
                eff.mult = 8;
                triggered = true;
            }
        } else if (j.id === "j_rough_gem") {
            if (cardIsSuitNormal(card, "Diamonds", smeared)) {
                eff.dollars = 1;
                out.dollarBuffer += 1;
                triggered = true;
            }
        } else if (j.id === "j_onyx_agate") {
            if (cardIsSuitNormal(card, "Clubs", smeared)) {
                eff.mult = 7;
                triggered = true;
            }
        } else if (j.id === "j_arrowhead") {
            if (cardIsSuitNormal(card, "Spades", smeared)) {
                eff.chips = 50;
                triggered = true;
            }
        } else if (j.id === "j_bloodstone") {
            if (cardIsSuitNormal(card, "Hearts", smeared) && rng.random("bloodstone") < env.probNormal / 2.0) {
                eff.xMult = 1.5;
                triggered = true;
            }
        } else if (j.id === "j_ancient") {
            if (env.ancientSuit && cardIsSuitNormal(card, env.ancientSuit, smeared)) {
                eff.xMult = 1.5;
                triggered = true;
            }
        } else if (j.id === "j_triboulet") {
            if (id === 12 || id === 13) {
                eff.xMult = 2.0;
                triggered = true;
            }
        } else if (j.id === "j_photograph") {
            let firstFaceSortId = -1;
            for (let k = 0; k < ctx.scoring.length; k++) {
                const sc = ctx.fullHand[ctx.scoring[k]];
                if (cardIsFaceNormal(sc, pareidolia)) {
                    firstFaceSortId = sc.sortId;
                    break;
                }
            }
            if (firstFaceSortId === card.sortId) {
                eff.xMult = 2.0;
                triggered = true;
            }
        } else if (j.id === "j_8_ball") {
            if (
                env.consumablesLen + out.consumableBuffer < env.consumableSlots &&
                id === 8 &&
                rng.random("8ball") < env.probNormal / 4.0
            ) {
                out.consumableBuffer += 1;
                out.events.push({ type: "create_consumable", set: "Tarot", append: "8ba" });
                triggered = true;
            }
        } else if (j.id === "j_scary_face") {
            if (cardIsFaceNormal(card, pareidolia)) {
                eff.chips = 30;
                triggered = true;
            }
        } else if (j.id === "j_smiley") {
            if (cardIsFaceNormal(card, pareidolia)) {
                eff.mult = 5;
                triggered = true;
            }
        } else if (j.id === "j_ticket") {
            if (card.enhancement === "m_gold") {
                eff.dollars = 4;
                out.dollarBuffer += 4;
                triggered = true;
            }
        } else if (j.id === "j_scholar") {
            if (id === 14) {
                eff.chips = 20;
                eff.mult = 4;
                triggered = true;
            }
        } else if (j.id === "j_walkie_talkie") {
            if (id === 10 || id === 4) {
                eff.chips = 10;
                eff.mult = 4;
                triggered = true;
            }
        } else if (j.id === "j_business") {
            if (cardIsFaceNormal(card, pareidolia) && rng.random("business") < env.probNormal / 2.0) {
                eff.dollars = 2;
                out.dollarBuffer += 2;
                triggered = true;
            }
        } else if (j.id === "j_even_steven") {
            if (id !== null && id <= 10 && id % 2 === 0) {
                eff.mult = 4;
                triggered = true;
            }
        } else if (j.id === "j_odd_todd") {
            if (id !== null && ((id <= 10 && id % 2 === 1) || id === 14)) {
                eff.chips = 31;
                triggered = true;
            }
        } else if (JOKER_SUIT_MULT[j.id]) {
            if (cardIsSuitNormal(card, JOKER_SUIT_MULT[j.id], smeared)) {
                eff.mult = 3;
                triggered = true;
            }
        }
        if (triggered) effs.push(eff);
    }
    return effs;
}
function getOnHeldCardEffects(jokers, ctx, card, env, out, rng) {
    const pareidolia = findJoker(jokers, "j_pareidolia");
    const effs = [];
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        const j = jokers[res.idx];
        const eff = { joker: jokers[i], hMult: 0, xMult: 0, dollars: 0 };
        let triggered = false;
        if (j.id === "j_shoot_the_moon") {
            if (card.rank === 12 && card.enhancement !== "m_stone") {
                if (!card.debuff) eff.hMult = 13;
                triggered = true;
            }
        } else if (j.id === "j_baron") {
            if (card.rank === 13 && card.enhancement !== "m_stone") {
                if (!card.debuff) eff.xMult = 1.5;
                triggered = true;
            }
        } else if (j.id === "j_reserved_parking") {
            if (cardIsFaceNormal(card, pareidolia) && rng.random("parking") < env.probNormal / 2.0) {
                eff.dollars = 1;
                out.dollarBuffer += 1;
                triggered = true;
            }
        } else if (j.id === "j_raised_fist") {
            let tempMult = 15;
            let tempId = 15;
            let raisedSortId = -1;
            for (let k = 0; k < ctx.held.length; k++) {
                const hc = ctx.held[k];
                if (tempId >= hc.rank && hc.enhancement !== "m_stone") {
                    tempMult = hc.nominal;
                    tempId = hc.rank;
                    raisedSortId = hc.sortId;
                }
            }
            if (raisedSortId === card.sortId) {
                if (!card.debuff) eff.hMult = 2 * tempMult;
                triggered = true;
            }
        }
        if (triggered) effs.push(eff);
    }
    return effs;
}
function getHeldCardRepetitions(jokers, hasEffects) {
    if (!hasEffects) return 0;
    let reps = 0;
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        if (jokers[res.idx].id === "j_mime") reps += 1;
    }
    return reps;
}

// ---- src/engine/jokers/area_hooks.js ----
function liveJokerXMult(jokers, idx, env) {
    const j = jokers[idx];
    if (j.id === "j_throwback") return 1.0 + env.skips * 0.25;
    if (j.id === "j_stencil") {
        let stencils = 0;
        for (let i = 0; i < jokers.length; i++) {
            if (jokers[i].id === "j_stencil") stencils++;
        }
        return env.jokerSlots - jokers.length + stencils;
    }
    return j.state.xMult;
}
function singleJokerMain(
    j,
    ctx,
    handsTable,
    njokers,
    swash,
    liveX,
    smeared,
    blindTriggered,
    env,
    out,
    dollarsRef,
    rng
) {
    const eff = { multMod: 0, chipMod: 0, xMultMod: 0 };
    if (j.id === "j_loyalty_card") {
        const n = env.handsPlayedTotal - j.handsAtCreate;
        const rem = (((4 - n) % 6) + 6) % 6;
        if (rem === 5) {
            eff.xMultMod = 4.0;
            return eff;
        }
        return null;
    }
    if (j.id !== "j_seeing_double" && liveX > 1.0) {
        const th = JOKER_TYPED_HAND[j.id];
        if (!th || ctx.pokerHands.results[th].length > 0) {
            eff.xMultMod = liveX;
            return eff;
        }
    }
    if (JOKER_T_MULT[j.id] && ctx.pokerHands.results[JOKER_TYPED_HAND[j.id]].length > 0) {
        eff.multMod = JOKER_T_MULT[j.id];
        return eff;
    }
    if (JOKER_T_CHIPS[j.id] && ctx.pokerHands.results[JOKER_TYPED_HAND[j.id]].length > 0) {
        eff.chipMod = JOKER_T_CHIPS[j.id];
        return eff;
    }
    if (j.id === "j_half") {
        if (ctx.fullHand.length <= 3) {
            eff.multMod = 20;
            return eff;
        }
    } else if (j.id === "j_abstract") {
        eff.multMod = 3 * njokers;
        return eff;
    } else if (j.id === "j_acrobat") {
        if (env.handsLeft === 0) {
            eff.xMultMod = 3.0;
            return eff;
        }
    } else if (j.id === "j_mystic_summit") {
        if (env.discardsLeft === 0) {
            eff.multMod = 15;
            return eff;
        }
    } else if (j.id === "j_misprint") {
        eff.multMod = rng.randomRange("misprint", 0, 23);
        return eff;
    } else if (j.id === "j_banner") {
        if (env.discardsLeft > 0) {
            eff.chipMod = 30 * env.discardsLeft;
            return eff;
        }
    } else if (j.id === "j_stuntman") {
        eff.chipMod = 250;
        return eff;
    } else if (j.id === "j_matador") {
        if (blindTriggered) {
            dollarsRef.value += 8;
            out.dollarBuffer += 8;
            return eff;
        }
    } else if (j.id === "j_supernova") {
        eff.multMod = handsTable[ctx.handType].played;
        return eff;
    } else if (j.id === "j_ceremonial") {
        if (j.state.mult > 0) {
            eff.multMod = j.state.mult;
            return eff;
        }
    } else if (j.id === "j_vagabond") {
        if (env.consumablesLen + out.consumableBuffer < env.consumableSlots && env.dollars <= 4) {
            out.consumableBuffer += 1;
            out.events.push({ type: "create_consumable", set: "Tarot", append: "vag" });
            return eff;
        }
    } else if (j.id === "j_superposition") {
        if (env.consumablesLen + out.consumableBuffer < env.consumableSlots) {
            let hasAce = false;
            for (let k = 0; k < ctx.scoring.length; k++) {
                const sc = ctx.fullHand[ctx.scoring[k]];
                if (sc.enhancement !== "m_stone" && sc.rank === 14) {
                    hasAce = true;
                    break;
                }
            }
            if (hasAce && ctx.pokerHands.results["Straight"].length > 0) {
                out.consumableBuffer += 1;
                out.events.push({ type: "create_consumable", set: "Tarot", append: "sup" });
                return null;
            }
        }
    } else if (j.id === "j_seance") {
        if (
            env.consumablesLen + out.consumableBuffer < env.consumableSlots &&
            ctx.pokerHands.results["Straight Flush"].length > 0
        ) {
            out.consumableBuffer += 1;
            out.events.push({ type: "create_consumable", set: "Spectral", append: "sea" });
            return null;
        }
    } else if (j.id === "j_flower_pot") {
        const order = ["Hearts", "Diamonds", "Spades", "Clubs"];
        const suits = [0, 0, 0, 0];
        for (let k = 0; k < ctx.scoring.length; k++) {
            const c = ctx.fullHand[ctx.scoring[k]];
            if (c.enhancement !== "m_wild") {
                for (let s = 0; s < 4; s++) {
                    if (cardIsSuitBypassDebuff(c, order[s], smeared) && suits[s] === 0) {
                        suits[s]++;
                        break;
                    }
                }
            }
        }
        for (let k = 0; k < ctx.scoring.length; k++) {
            const c = ctx.fullHand[ctx.scoring[k]];
            if (c.enhancement === "m_wild") {
                for (let s = 0; s < 4; s++) {
                    if (cardIsSuitNormal(c, order[s], smeared) && suits[s] === 0) {
                        suits[s]++;
                        break;
                    }
                }
            }
        }
        if (suits[0] > 0 && suits[1] > 0 && suits[2] > 0 && suits[3] > 0) {
            eff.xMultMod = 3.0;
            return eff;
        }
    } else if (j.id === "j_seeing_double") {
        const order = ["Hearts", "Diamonds", "Spades", "Clubs"];
        const suits = [0, 0, 0, 0];
        for (let k = 0; k < ctx.scoring.length; k++) {
            const c = ctx.fullHand[ctx.scoring[k]];
            if (c.enhancement !== "m_wild") {
                for (let s = 0; s < 4; s++) {
                    if (cardIsSuitNormal(c, order[s], smeared)) suits[s]++;
                }
            }
        }
        const wildOrder = [
            [3, "Clubs"],
            [1, "Diamonds"],
            [2, "Spades"],
            [0, "Hearts"],
        ];
        for (let k = 0; k < ctx.scoring.length; k++) {
            const c = ctx.fullHand[ctx.scoring[k]];
            if (c.enhancement === "m_wild") {
                for (let s = 0; s < 4; s++) {
                    const idxS = wildOrder[s][0];
                    if (cardIsSuitNormal(c, wildOrder[s][1], smeared) && suits[idxS] === 0) {
                        suits[idxS]++;
                        break;
                    }
                }
            }
        }
        if (suits[3] > 0 && (suits[0] > 0 || suits[1] > 0 || suits[2] > 0)) {
            eff.xMultMod = 2.0;
            return eff;
        }
    } else if (j.id === "j_wee") {
        eff.chipMod = j.state.chips;
        return eff;
    } else if (j.id === "j_castle") {
        if (j.state.chips > 0) {
            eff.chipMod = j.state.chips;
            return eff;
        }
    } else if (j.id === "j_blue_joker") {
        if (env.deckLen > 0) {
            eff.chipMod = 2 * env.deckLen;
            return eff;
        }
    } else if (j.id === "j_erosion") {
        const liveCards = env.playingCardsLen + out.playingCardsDelta;
        const missing = env.startingDeckSize - liveCards;
        if (missing > 0) {
            eff.multMod = 4 * missing;
            return eff;
        }
    } else if (j.id === "j_square" || j.id === "j_runner" || j.id === "j_ice_cream") {
        eff.chipMod = j.state.chips;
        return eff;
    } else if (j.id === "j_stone") {
        if (env.stoneTally > 0) {
            eff.chipMod = 25 * env.stoneTally;
            return eff;
        }
    } else if (j.id === "j_steel_joker") {
        if (env.steelTally > 0) {
            eff.xMultMod = 1.0 + 0.2 * env.steelTally;
            return eff;
        }
    } else if (j.id === "j_bull") {
        const total = env.dollars + out.dollarBuffer;
        if (total > 0) {
            eff.chipMod = 2 * total;
            return eff;
        }
    } else if (j.id === "j_drivers_license") {
        if (env.driverTally >= 16) {
            eff.xMultMod = 3.0;
            return eff;
        }
    } else if (j.id === "j_blackboard") {
        let allBlack = true;
        for (let k = 0; k < ctx.held.length; k++) {
            const hc = ctx.held[k];
            if (!cardIsSuitFlush(hc, "Clubs", smeared) && !cardIsSuitFlush(hc, "Spades", smeared)) {
                allBlack = false;
                break;
            }
        }
        if (allBlack) {
            eff.xMultMod = 3.0;
            return eff;
        }
    } else if (j.id === "j_stencil") {
        if (env.jokerSlots - njokers > 0) {
            eff.xMultMod = liveX;
            return eff;
        }
    } else if (j.id === "j_swashbuckler") {
        if (swash > 0) {
            eff.multMod = swash;
            return eff;
        }
    } else if (j.id === "j_joker") {
        eff.multMod = 4;
        return eff;
    } else if (
        j.id === "j_trousers" ||
        j.id === "j_ride_the_bus" ||
        j.id === "j_flash" ||
        j.id === "j_popcorn" ||
        j.id === "j_green_joker" ||
        j.id === "j_red_card"
    ) {
        if (j.state.mult > 0) {
            eff.multMod = j.state.mult;
            return eff;
        }
    } else if (j.id === "j_fortune_teller") {
        if (env.tarotsUsed > 0) {
            eff.multMod = env.tarotsUsed;
            return eff;
        }
    } else if (j.id === "j_gros_michel") {
        eff.multMod = 15;
        return eff;
    } else if (j.id === "j_cavendish") {
        eff.xMultMod = 3.0;
        return eff;
    } else if (j.id === "j_card_sharp") {
        if (handsTable[ctx.handType].playedThisRound > 1) {
            eff.xMultMod = 3.0;
            return eff;
        }
    } else if (j.id === "j_bootstraps") {
        const total = env.dollars + out.dollarBuffer;
        const steps = Math.floor(total / 5.0);
        if (steps >= 1) {
            eff.multMod = 2 * steps;
            return eff;
        }
    } else if (j.id === "j_caino") {
        if (j.state.extra > 1.0) {
            eff.xMultMod = j.state.extra;
            return eff;
        }
    }
    return null;
}
function runJokerAreaPhase(jokers, ctx, handsTable, blindTriggered, env, out, dollarsRef, rng, emitEvent) {
    const njokers = jokers.length;
    const total = njokers + env.consumableKeys.length;
    const smeared = findJoker(jokers, "j_smeared");
    for (let i = 0; i < total; i++) {
        const edition = i < njokers && !jokers[i].debuffed ? jokers[i].edition : null;
        const edMods = editionScoringMods(edition);
        if (edMods.chips > 0) {
            emitEvent({
                kind: "joker_edition",
                joker: jokers[i],
                dChips: edMods.chips,
                dMult: 0,
                xMult: 0,
                label: "+" + edMods.chips,
            });
        }
        if (edMods.mult > 0) {
            emitEvent({
                kind: "joker_edition",
                joker: jokers[i],
                dChips: 0,
                dMult: edMods.mult,
                xMult: 0,
                label: "+" + edMods.mult,
            });
        }
        if (i < njokers) {
            const res = resolveEffectiveJoker(jokers, i);
            if (res) {
                const target = jokers[res.idx];
                const swash = swashbucklerMult(jokers, res.idx, env.discountPercent);
                const liveX = liveJokerXMult(jokers, res.idx, env);
                const eff = singleJokerMain(
                    target,
                    ctx,
                    handsTable,
                    njokers,
                    swash,
                    liveX,
                    smeared,
                    blindTriggered,
                    env,
                    out,
                    dollarsRef,
                    rng
                );
                if (eff && (eff.multMod !== 0 || eff.chipMod !== 0 || eff.xMultMod !== 0)) {
                    emitEvent({
                        kind: "joker_main",
                        joker: jokers[i],
                        dChips: eff.chipMod,
                        dMult: eff.multMod,
                        xMult: eff.xMultMod,
                    });
                }
            }
        } else {
            const cKey = env.consumableKeys[i - njokers];
            const cMeta = CONSUMABLE_BY_ID[cKey];
            if (env.observatory && cMeta && cMeta.handType === ctx.handType) {
                emitEvent({ kind: "observatory", key: cKey, xMult: 1.5 });
            }
        }
        if (i < njokers) {
            const otherRarity = jokers[i].rarity;
            const otherSortId = jokers[i].sortId;
            for (let v = 0; v < njokers; v++) {
                const resV = resolveEffectiveJoker(jokers, v);
                if (!resV) continue;
                const jv = jokers[resV.idx];
                if (jv.id === "j_baseball" && otherRarity === 2 && jv.sortId !== otherSortId) {
                    emitEvent({ kind: "joker_on_joker", joker: jokers[v], target: jokers[i], xMult: 1.5 });
                }
            }
        }
        if (edMods.xMult > 0) {
            emitEvent({
                kind: "joker_edition",
                joker: jokers[i],
                dChips: 0,
                dMult: 0,
                xMult: edMods.xMult,
                label: "X" + edMods.xMult,
            });
        }
    }
}

// ---- src/engine/jokers/lifecycle_hooks.js ----
function runSettingBlindHooks(jokers, env, out, rng) {
    const sliced = Object.create(null);
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        const target = jokers[res.idx];
        const bp = res.blueprint;
        if (sliced[target.sortId]) continue;
        const rootSliced = !!sliced[jokers[i].sortId];
        if (target.id === "j_chicot" && !bp && env.blindIsBoss) {
            out.events.push({ type: "disable_boss" });
        } else if (target.id === "j_madness" && !bp && !env.blindIsBoss) {
            target.state.xMult += 0.5;
            const cand = [];
            for (let k = 0; k < jokers.length; k++) {
                const jk = jokers[k];
                if (jk.sortId !== target.sortId && !jk.eternal && !sliced[jk.sortId]) {
                    cand.push(jk.sortId);
                }
            }
            if (cand.length > 0) {
                cand.sort((a, b) => a - b);
                const pick = cand[rng.randomRange("madness", 1, cand.length) - 1];
                if (!rootSliced) {
                    sliced[pick] = true;
                    out.events.push({ type: "destroy_joker", sortId: pick });
                }
            }
        } else if (target.id === "j_burglar" && !rootSliced) {
            out.events.push({ type: "burglar" });
        } else if (target.id === "j_riff_raff" && !rootSliced && jokers.length + out.jokerBuffer < env.jokerSlots) {
            const count = Math.min(2, env.jokerSlots - (jokers.length + out.jokerBuffer));
            if (count > 0) {
                out.jokerBuffer += count;
                out.events.push({ type: "create_jokers", count });
            }
        } else if (
            target.id === "j_cartomancer" &&
            !rootSliced &&
            env.consumablesLen + out.consumableBuffer < env.consumableSlots
        ) {
            out.consumableBuffer += 1;
            out.events.push({ type: "create_consumable", set: "Tarot", append: "car" });
        } else if (target.id === "j_ceremonial" && !bp) {
            if (res.idx + 1 < jokers.length) {
                const victim = jokers[res.idx + 1];
                if (!victim.eternal && !sliced[victim.sortId]) {
                    sliced[victim.sortId] = true;
                    out.jokerBuffer -= 1;
                    const sc = jokerSellCost(victim, env.discountPercent);
                    target.state.mult += 2 * sc;
                    out.events.push({ type: "destroy_joker", sortId: victim.sortId });
                }
            }
        } else if (target.id === "j_marble" && !rootSliced) {
            out.events.push({ type: "create_marble_stone" });
            applyPlayingCardsAdded(jokers, 1);
        }
    }
}
function runFirstHandDrawnHooks(jokers, out) {
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        if (jokers[res.idx].id === "j_certificate") {
            out.events.push({ type: "create_certificate" });
            applyPlayingCardsAdded(jokers, 1);
        }
    }
}
function checkJokerDestroysCard(jokers, fullHand, env, out) {
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res || res.blueprint) continue;
        const j = jokers[res.idx];
        if (
            j.id === "j_sixth_sense" &&
            fullHand.length === 1 &&
            fullHand[0].enhancement !== "m_stone" &&
            fullHand[0].rank === 6 &&
            env.handsPlayedRound === 0
        ) {
            if (env.consumablesLen + out.consumableBuffer < env.consumableSlots) {
                out.consumableBuffer += 1;
                out.events.push({ type: "create_consumable", set: "Spectral", append: "sixth" });
            }
            return true;
        }
    }
    return false;
}
function runOnCardsDestroyedHooks(jokers, destroyedCards) {
    const pareidolia = findJoker(jokers, "j_pareidolia");
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res || res.blueprint) continue;
        const j = jokers[res.idx];
        if (j.id === "j_caino") {
            let faces = 0;
            for (let k = 0; k < destroyedCards.length; k++) {
                if (cardIsFaceNormal(destroyedCards[k], pareidolia)) faces++;
            }
            j.state.extra += faces;
        } else if (j.id === "j_glass") {
            let glass = 0;
            for (let k = 0; k < destroyedCards.length; k++) {
                if (destroyedCards[k].enhancement === "m_glass") glass++;
            }
            j.state.xMult += 0.75 * glass;
        }
    }
}
function runAfterHandHooks(jokers, out) {
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res || res.blueprint) continue;
        const j = jokers[res.idx];
        if (j.id === "j_ice_cream") {
            if (j.state.chips - 5 <= 0) out.events.push({ type: "destroy_joker", sortId: j.sortId });
            else j.state.chips -= 5;
        } else if (j.id === "j_selzer") {
            if (j.state.extra - 1 <= 0) out.events.push({ type: "destroy_joker", sortId: j.sortId });
            else j.state.extra -= 1;
        }
    }
}
function runOnDebuffedHandHooks(jokers, blindTriggered, dollarsRef, out) {
    if (!blindTriggered) return;
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        if (jokers[res.idx].id === "j_matador") {
            dollarsRef.value += 8;
            out.dollarBuffer += 8;
        }
    }
}
function runPreDiscardHooks(jokers, selected, hook, handsTable, mods, env, levelUpFn) {
    if (hook || env.discardsUsedRound > 0) return;
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        if (jokers[res.idx].id === "j_burnt") {
            levelUpFn(selected, mods);
        }
    }
}
function runOnDiscardCardHooks(jokers, card, selected, env, out, dollarsRef) {
    const pareidolia = findJoker(jokers, "j_pareidolia");
    const smeared = findJoker(jokers, "j_smeared");
    const last = selected.length > 0 && selected[selected.length - 1].sortId === card.sortId;
    let removed = false;
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        const j = jokers[res.idx];
        const bp = res.blueprint;
        if (j.id === "j_ramen" && !bp) {
            if (j.state.xMult - 0.01 <= 1.0) out.events.push({ type: "destroy_joker", sortId: j.sortId });
            else j.state.xMult -= 0.01;
        } else if (j.id === "j_yorick" && !bp) {
            if (j.state.extra <= 1) {
                j.state.extra = 23;
                j.state.xMult += 1.0;
            } else {
                j.state.extra -= 1;
            }
        } else if (j.id === "j_trading" && !bp) {
            if (env.discardsUsedRound <= 0 && selected.length === 1) {
                dollarsRef.value += 3;
                removed = true;
            }
        } else if (j.id === "j_castle" && !bp) {
            if (!card.debuff && cardIsSuitNormal(card, env.castleSuit, smeared)) {
                j.state.chips += 3;
            }
        } else if (j.id === "j_mail") {
            if (!card.debuff && card.enhancement !== "m_stone" && card.rank === env.mailCardId) {
                dollarsRef.value += 5;
            }
        } else if (j.id === "j_hit_the_road" && !bp) {
            if (!card.debuff && card.enhancement !== "m_stone" && card.rank === 11) {
                j.state.xMult += 0.5;
            }
        } else if (j.id === "j_green_joker" && !bp) {
            if (last) j.state.mult = Math.max(0, j.state.mult - 1);
        } else if (j.id === "j_faceless" && last) {
            let faces = 0;
            for (let k = 0; k < selected.length; k++) {
                if (cardIsFaceNormal(selected[k], pareidolia)) faces++;
            }
            if (faces >= 3) dollarsRef.value += 5;
        }
    }
    return removed;
}
function runEndOfRoundJokerHooks(jokers, handsTable, gameOver, env, out, rng) {
    let go = gameOver;
    let savedAny = false;
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res || res.blueprint) continue;
        const j = jokers[res.idx];
        if (j.id === "j_campfire") {
            if (env.blindIsBoss && j.state.xMult > 1.0) j.state.xMult = 1.0;
        } else if (j.id === "j_rocket") {
            if (env.blindIsBoss) j.state.extra += 2;
        } else if (j.id === "j_turtle_bean") {
            if (j.state.extra - 1 <= 0) {
                out.events.push({ type: "destroy_joker", sortId: j.sortId });
            } else {
                j.state.extra -= 1;
                out.events.push({ type: "turtle_bean_shrink" });
            }
        } else if (j.id === "j_invisible") {
            j.state.extra += 1;
        } else if (j.id === "j_popcorn") {
            if (j.state.mult - 4 <= 0) out.events.push({ type: "destroy_joker", sortId: j.sortId });
            else j.state.mult -= 4;
        } else if (j.id === "j_todo_list") {
            const pool = [];
            for (let k = 0; k < HANDS_PAIRS_ORDER.length; k++) {
                const ht = HANDS_PAIRS_ORDER[k];
                if (handsTable[ht] && handsTable[ht].visible && ht !== j.state.toDoHand) pool.push(ht);
            }
            if (pool.length === 0) {
                j.state.toDoHand = "High Card";
            } else {
                const drawn = pool[rng.randomRange("to_do", 1, pool.length) - 1];
                j.state.toDoHand = rng.picks
                    ? rng.picks.decide({ kind: "todo_reroll", sort_id: j.sortId }, drawn, pool)
                    : drawn;
            }
        } else if (j.id === "j_egg") {
            j.extraValue += 3;
        } else if (j.id === "j_gift") {
            out.events.push({ type: "gift_card" });
        } else if (j.id === "j_hit_the_road") {
            if (j.state.xMult > 1.0) j.state.xMult = 1.0;
        } else if (j.id === "j_gros_michel") {
            if (rng.random("gros_michel") < env.probNormal / 6.0) {
                out.events.push({ type: "destroy_joker", sortId: j.sortId });
                out.events.push({ type: "set_gros_michel_extinct" });
            }
        } else if (j.id === "j_cavendish") {
            if (rng.random("cavendish") < env.probNormal / 1000.0) {
                out.events.push({ type: "destroy_joker", sortId: j.sortId });
            }
        } else if (j.id === "j_mr_bones") {
            if (go && env.blindChips > 0 && env.gameChips / env.blindChips >= 0.25) {
                out.events.push({ type: "destroy_joker", sortId: j.sortId });
                go = false;
                savedAny = true;
            }
        }
    }
    return savedAny;
}
function getJokerDollarBonus(jokers, env) {
    let total = 0;
    for (let i = 0; i < jokers.length; i++) {
        const j = jokers[i];
        if (j.debuffed) continue;
        if (j.id === "j_golden") total += 4;
        else if (j.id === "j_cloud_9") total += env.nineTally;
        else if (j.id === "j_rocket") total += Math.floor(j.state.extra);
        else if (j.id === "j_satellite") total += env.planetsUsed;
        else if (j.id === "j_delayed_grat" && env.discardsUsedRound === 0 && env.discardsLeft > 0) {
            total += 2 * env.discardsLeft;
        }
    }
    return total;
}

// ---- src/engine/scoring.js ----
function evalCardPlay(card, probNormal, rng) {
    const eff = {
        chips: 0,
        mult: 0,
        xMult: 0,
        pDollars: 0,
        edChips: 0,
        edMult: 0,
        edXMult: 0,
    };
    let luckyTrigger = false;
    if (card.debuff) return { eff, luckyTrigger };
    eff.chips = cardChipBonus(card);
    if (card.enhancement === "m_mult") {
        eff.mult = 4;
    } else if (card.enhancement === "m_lucky") {
        if (rng.random("lucky_mult") < probNormal / 5.0) {
            luckyTrigger = true;
            eff.mult = 20;
        }
    }
    if (card.enhancement === "m_glass") {
        eff.xMult = 2.0;
    }
    let pDollars = 0;
    if (card.seal === "Gold") pDollars += 3;
    if (card.enhancement === "m_lucky" && rng.random("lucky_money") < probNormal / 15.0) {
        luckyTrigger = true;
        pDollars += 20;
    }
    eff.pDollars = pDollars;
    const ed = editionScoringMods(card.edition);
    eff.edChips = ed.chips;
    eff.edMult = ed.mult;
    eff.edXMult = ed.xMult;
    return { eff, luckyTrigger };
}
function evalCardHeld(card) {
    if (card.debuff) return { xMult: 0 };
    if (card.enhancement === "m_steel") return { xMult: 1.5 };
    return { xMult: 0 };
}
function evaluatePlay(ctx) {
    const {
        play,
        held,
        jokers,
        handsTable,
        rng,
        blind,
        mostPlayed,
        dollarsRef,
        mods,
        probNormal,
        balance,
        chipsDollarCap,
        env,
        out,
    } = ctx;
    const dollarsBefore = dollarsRef.value;
    const info = getPokerHandInfo(play, mods);
    const handType = info.handType;
    let scoring = info.scoring;
    const pokerHands = info.pokerHands;
    const row = handsTable[handType];
    row.played += 1;
    row.playedThisRound += 1;
    row.visible = true;
    if (findJoker(jokers, "j_splash")) {
        scoring = [];
        for (let i = 0; i < play.length; i++) scoring.push(i);
    } else {
        for (let i = 0; i < play.length; i++) {
            if (play[i].enhancement === "m_stone" && scoring.indexOf(i) === -1) {
                scoring.push(i);
            }
        }
    }
    scoring.sort((a, b) => a - b);
    const dollarsBeforeBlind = dollarsRef.value;
    const debuffedHand = debuffHandForBlind(blind, play.length, handType, handsTable, dollarsRef, mostPlayed);
    if (dollarsRef.value !== dollarsBeforeBlind) {
        env.dollars = dollarsRef.value;
    }
    let handChips = 0;
    let mult = 0;
    const destroyed = [];
    const events = [];
    const hCtx = {
        fullHand: play,
        scoring: scoring,
        handType: handType,
        held: held,
        pokerHands: pokerHands,
        handsTable: handsTable,
    };
    function redebuffPlayCard(idx, pareidolia, smeared) {
        play[idx].debuff = isCardDebuffedByBlind(blind, play[idx], pareidolia, smeared);
        play[idx].playedThisAnte = false;
    }
    if (!debuffedHand) {
        runBeforeHandHooks(
            jokers,
            hCtx,
            env,
            out,
            dollarsRef,
            rng,
            (ht, amt) => levelUpHand(handsTable, ht, amt),
            redebuffPlayCard
        );
        mult = handsTable[handType].mult;
        handChips = handsTable[handType].chips;
        if (blind) {
            const modRes = modifyHandForBlind(blind, mult, handChips);
            mult = modRes.mult;
            handChips = modRes.handChips;
            if (modRes.modded) {
                events.push({ kind: "blind_mod", chips: handChips, mult: mult });
            }
        }
        for (let sIdx = 0; sIdx < scoring.length; sIdx++) {
            const i = scoring[sIdx];
            if (play[i].debuff) {
                if (blind) blind.triggered = true;
                events.push({ kind: "card_debuffed", card: play[i] });
                continue;
            }
            let reps = 1;
            if (play[i].seal === "Red") reps += 1;
            reps += getScoringCardRepetitions(jokers, hCtx, play[i], env);
            for (let r = 0; r < reps; r++) {
                const { eff: baseEff, luckyTrigger } = evalCardPlay(play[i], probNormal, rng);
                if (baseEff.pDollars > 0) out.dollarBuffer += baseEff.pDollars;
                const jEffs = getOnScoringCardEffects(jokers, hCtx, play[i], luckyTrigger, env, out, rng);
                if (baseEff.chips !== 0) handChips += baseEff.chips;
                if (baseEff.mult !== 0) mult += baseEff.mult;
                if (baseEff.pDollars !== 0) dollarsRef.value += baseEff.pDollars;
                if (baseEff.xMult !== 0) mult *= baseEff.xMult;
                if (baseEff.edChips !== 0) handChips += baseEff.edChips;
                if (baseEff.edMult !== 0) mult += baseEff.edMult;
                if (baseEff.edXMult !== 0) mult *= baseEff.edXMult;
                events.push({
                    kind: "card",
                    card: play[i],
                    retrigger: r > 0,
                    dChips: baseEff.chips + baseEff.edChips,
                    dMult: baseEff.mult + baseEff.edMult,
                    xMult: (baseEff.xMult || 1) * (baseEff.edXMult || 1),
                    dMoney: baseEff.pDollars,
                    curChips: handChips,
                    curMult: mult,
                });
                for (let k = 0; k < jEffs.length; k++) {
                    const je = jEffs[k];
                    if (je.chips !== 0) handChips += je.chips;
                    if (je.mult !== 0) mult += je.mult;
                    if (je.dollars !== 0) dollarsRef.value += je.dollars;
                    if (je.xMult !== 0) mult *= je.xMult;
                    if (je.permaBonus !== 0) play[i].permaBonus = (play[i].permaBonus || 0) + je.permaBonus;
                    events.push({
                        kind: "card_joker",
                        card: play[i],
                        joker: je.joker,
                        dChips: je.chips,
                        dMult: je.mult,
                        xMult: je.xMult || 1,
                        dMoney: je.dollars,
                        permaBonus: je.permaBonus,
                        curChips: handChips,
                        curMult: mult,
                    });
                }
            }
        }
        for (let hi = 0; hi < held.length; hi++) {
            let total = 1;
            let j = 0;
            while (j < total) {
                const card = held[hi];
                const baseEff = evalCardHeld(card);
                const jEffs = getOnHeldCardEffects(jokers, hCtx, card, env, out, rng);
                if (j === 0) {
                    const hasEffects = baseEff.xMult !== 0 || jEffs.length > 0;
                    if (card.seal === "Red" && !card.debuff && hasEffects) total += 1;
                    total += getHeldCardRepetitions(jokers, hasEffects);
                }
                if (baseEff.xMult !== 0) {
                    mult *= baseEff.xMult;
                    events.push({
                        kind: "held_card",
                        card: card,
                        xMult: baseEff.xMult,
                        curChips: handChips,
                        curMult: mult,
                    });
                }
                for (let k = 0; k < jEffs.length; k++) {
                    const je = jEffs[k];
                    if (je.dollars !== 0) dollarsRef.value += je.dollars;
                    if (je.hMult !== 0) mult += je.hMult;
                    if (je.xMult !== 0) mult *= je.xMult;
                    events.push({
                        kind: "held_joker",
                        card: card,
                        joker: je.joker,
                        dMult: je.hMult,
                        xMult: je.xMult || 1,
                        dMoney: je.dollars,
                        curChips: handChips,
                        curMult: mult,
                    });
                }
                j++;
            }
        }
        const blindTriggered = blind ? !!blind.triggered : false;
        runJokerAreaPhase(jokers, hCtx, handsTable, blindTriggered, env, out, dollarsRef, rng, (ev) => {
            if (ev.dChips) handChips += ev.dChips;
            if (ev.dMult) mult += ev.dMult;
            if (ev.xMult) mult *= ev.xMult;
            ev.curChips = handChips;
            ev.curMult = mult;
            events.push(ev);
        });
        if (balance) {
            const half = Math.floor((handChips + mult) / 2.0);
            handChips = half;
            mult = half;
            events.push({ kind: "plasma", curChips: handChips, curMult: mult });
        }
        if (chipsDollarCap) {
            const cap = Math.max(0, dollarsRef.value);
            if (handChips > cap) {
                handChips = cap;
                events.push({ kind: "chips_cap", curChips: handChips, curMult: mult });
            }
        }
        for (let sIdx = 0; sIdx < scoring.length; sIdx++) {
            const idx = scoring[sIdx];
            const card = play[idx];
            let d = checkJokerDestroysCard(jokers, play, env, out);
            if (card.enhancement === "m_glass" && !card.debuff && rng.random("glass") < probNormal / 4.0) {
                d = true;
            }
            if (d) {
                destroyed.push(idx);
                if (card.enhancement === "m_glass" && !card.debuff) {
                    events.push({ kind: "glass_shatter", card: play[idx] });
                }
            }
        }
        if (destroyed.length > 0) {
            const dCards = destroyed.map((i) => play[i]);
            runOnCardsDestroyedHooks(jokers, dCards);
        }
    } else {
        mult = 0;
        handChips = 0;
        const blindTriggered = blind ? !!blind.triggered : false;
        runOnDebuffedHandHooks(jokers, blindTriggered, dollarsRef, out);
        events.push({ kind: "hand_debuffed", curChips: 0, curMult: 0 });
    }
    const score = Math.floor(handChips * mult);
    runAfterHandHooks(jokers, out);
    return {
        handType,
        scoring,
        chips: handChips,
        mult,
        score,
        debuffedHand,
        destroyed,
        dollarsDelta: dollarsRef.value - dollarsBefore,
        events,
        baseChips: handsTable[handType].chips,
        baseMult: handsTable[handType].mult,
        level: handsTable[handType].level,
    };
}

// ---- src/engine/pools.js ----
function elementIndex(rng, key, len) {
    return rng.randomRange(key, 1, len) - 1;
}
function poolDraw(rng, pool, poolKey) {
    let center = pool[elementIndex(rng, poolKey, pool.length)];
    let it = 1;
    while (center === "UNAVAILABLE") {
        it += 1;
        center = pool[elementIndex(rng, poolKey + "_resample" + it, pool.length)];
    }
    return center;
}
function pollEdition(rng, key, mod, noNeg, guaranteed, editionRate) {
    const poll = rng.random(key);
    const rate = editionRate || 1.0;
    const m = mod || 1.0;
    if (guaranteed) {
        if (poll > 1.0 - 0.003 * 25.0 && !noNeg) return "negative";
        if (poll > 1.0 - 0.006 * 25.0) return "polychrome";
        if (poll > 1.0 - 0.02 * 25.0) return "holo";
        if (poll > 1.0 - 0.04 * 25.0) return "foil";
        return null;
    }
    if (poll > 1.0 - 0.003 * m && !noNeg) return "negative";
    if (poll > 1.0 - 0.006 * rate * m) return "polychrome";
    if (poll > 1.0 - 0.02 * rate * m) return "holo";
    if (poll > 1.0 - 0.04 * rate * m) return "foil";
    return null;
}
function getPackRoll(rng, key, ante, bannedKeys) {
    let cume = 0.0;
    const eligible = [];
    for (let i = 0; i < BOOSTER_DEFS.length; i++) {
        const b = BOOSTER_DEFS[i];
        if (bannedKeys && bannedKeys[b.id]) continue;
        eligible.push(b);
        cume += b.weight;
    }
    if (eligible.length === 0) return BOOSTER_DEFS[0];
    const poll = rng.random(key + ante) * cume;
    let it = 0.0;
    for (let i = 0; i < eligible.length; i++) {
        const b = eligible[i];
        it += b.weight;
        if (it >= poll && it - b.weight <= poll) return b;
    }
    return eligible[eligible.length - 1];
}
function hasEnhancementInRun(run, gate) {
    const lists = [run.deck, run.hand, run.discardPile];
    for (let a = 0; a < lists.length; a++) {
        const arr = lists[a];
        for (let i = 0; i < arr.length; i++) {
            if (arr[i].enhancement === gate) return true;
        }
    }
    return false;
}
function isUsed(run, key, showman) {
    return !showman && (run.usedKeys[key] || 0) > 0;
}
function getCurrentPool(run, spec) {
    const pool = [];
    let poolSize = 0;
    const showman = !!run.showmanOwned();
    const banned = run.bannedKeys || null;
    const unlocked = run.unlockedKeys || null;
    function push(key, add) {
        if (add) {
            pool.push(key);
            poolSize++;
        } else {
            pool.push("UNAVAILABLE");
        }
    }
    let poolKey = "";
    let fallback = "j_joker";
    let legendary = false;
    if (spec.type === "Joker") {
        legendary = !!spec.legendary;
        let r = 1;
        if (legendary) {
            r = 4;
        } else {
            const poll =
                spec.rarity !== null && spec.rarity !== undefined
                    ? spec.rarity
                    : run.rng.random("rarity" + run.ante + (spec.append || ""));
            if (poll > 0.95) r = 3;
            else if (poll > 0.7) r = 2;
            else r = 1;
        }
        for (let i = 0; i < JOKER_DEFS.length; i++) {
            const m = JOKER_DEFS[i];
            if (m.rarity !== r) continue;
            let add = !isUsed(run, m.id, showman);
            if (add && banned && banned[m.id]) add = false;
            if (add && !legendary && unlocked && !unlocked[m.id]) add = false;
            if (add && m.enhancementGate) {
                add = hasEnhancementInRun(run, m.enhancementGate);
            }
            if (m.noPoolFlag && run.poolFlags[m.noPoolFlag]) add = false;
            if (m.yesPoolFlag && !run.poolFlags[m.yesPoolFlag]) add = false;
            push(m.id, add);
        }
        const app = legendary ? "" : spec.append || "";
        poolKey = "Joker" + r + app;
        fallback = "j_joker";
    } else if (spec.type === "Consumable") {
        const set = spec.set || "Tarot";
        if (set === "Tarot") {
            for (let i = 0; i < TAROT_DEFS.length; i++) {
                const id = TAROT_DEFS[i].id;
                push(id, (!banned || !banned[id]) && !isUsed(run, id, showman));
            }
            fallback = "c_strength";
        } else if (set === "Planet") {
            for (let i = 0; i < PLANET_DEFS.length; i++) {
                const m = PLANET_DEFS[i];
                let add = (!banned || !banned[m.id]) && !isUsed(run, m.id, showman);
                if (add && m.softlock && m.handType) {
                    const row = run.hands[m.handType];
                    add = !!(row && row.played > 0);
                }
                push(m.id, add);
            }
            fallback = "c_pluto";
        } else {
            for (let i = 0; i < SPECTRAL_DEFS.length; i++) {
                const m = SPECTRAL_DEFS[i];
                push(m.id, !m.hidden && (!banned || !banned[m.id]) && !isUsed(run, m.id, showman));
            }
            fallback = "c_incantation";
        }
        poolKey = set + (spec.append || "");
    } else if (spec.type === "Voucher") {
        const shopVouchers = run.shop && run.shop.vouchers ? run.shop.vouchers.map((v) => v.id) : [];
        for (let i = 0; i < VOUCHER_DEFS.length; i++) {
            const m = VOUCHER_DEFS[i];
            let add = !isUsed(run, m.id, showman) && !run.usedVouchers[m.id];
            if (add && banned && banned[m.id]) add = false;
            if (add && unlocked && !unlocked[m.id]) add = false;
            if (add && m.requires) {
                add = !!run.usedVouchers[m.requires];
            }
            if (add && shopVouchers.indexOf(m.id) !== -1) {
                add = false;
            }
            push(m.id, add);
        }
        poolKey = "Voucher";
        fallback = "v_blank";
    } else if (spec.type === "Tag") {
        for (let i = 0; i < TAG_DEFS.length; i++) {
            const m = TAG_DEFS[i];
            const add = (!m.minAnte || m.minAnte <= run.ante) && (!banned || !banned[m.id]);
            push(m.id, add);
        }
        poolKey = "Tag";
        fallback = "tag_handy";
    } else if (spec.type === "Enhanced") {
        for (let i = 0; i < ENHANCED_POOL.length; i++) {
            push(ENHANCED_POOL[i], true);
        }
        poolKey = "Enhanced" + (spec.append || "");
        fallback = "m_bonus";
    }
    const finalPool = poolSize === 0 ? [fallback] : pool;
    const finalKey = legendary ? poolKey : poolKey + run.ante;
    return { pool: finalPool, poolKey: finalKey };
}
function rollFromPool(run, spec) {
    const { pool, poolKey } = getCurrentPool(run, spec);
    return poolDraw(run.rng, pool, poolKey);
}
function planetForHand(handType) {
    for (let i = 0; i < PLANET_DEFS.length; i++) {
        if (PLANET_DEFS[i].handType === handType) return PLANET_DEFS[i].id;
    }
    return "c_pluto";
}
function handForPlanet(key) {
    const m = CONSUMABLE_BY_ID[key];
    return m && m.handType ? m.handType : null;
}

// ---- src/engine/consumables.js ----
function isTargetingState(run) {
    if (run.state === "PLAYING") return true;
    if (run.state === "PACK_OPEN" && run.pack) {
        return run.pack.kind === "Arcana" || run.pack.kind === "Spectral" || run.pack.kind === "Celestial";
    }
    return false;
}
function editionlessJokerSortIds(run) {
    const ids = [];
    for (let i = 0; i < run.jokers.length; i++) {
        if (!run.jokers[i].edition) ids.push(run.jokers[i].sortId);
    }
    return ids;
}
function canUseConsumable(run, key, targets) {
    if (run.state === "GAME_OVER" || run.state === "WON") return { ok: false, reason: "Game ended" };
    const tList = targets || [];
    const seen = Object.create(null);
    for (let i = 0; i < tList.length; i++) {
        const idx = tList[i];
        if (idx < 0 || idx >= run.hand.length || seen[idx]) return { ok: false, reason: "Invalid target" };
        seen[idx] = true;
    }
    const meta = CONSUMABLE_BY_ID[key];
    if (!meta) return { ok: false, reason: "Unknown consumable" };
    if (
        key === "c_hermit" ||
        key === "c_temperance" ||
        key === "c_black_hole" ||
        key === "c_high_priestess" ||
        key === "c_emperor" ||
        meta.set === "Planet"
    ) {
        if (
            (key === "c_high_priestess" || key === "c_emperor") &&
            !run.consumables.some((c) => c.id === key) &&
            run.consumables.length >= run.consumableSlots
        ) {
            return { ok: false, reason: "No consumable slot" };
        }
        return { ok: true };
    }
    if (key === "c_wheel_of_fortune" || key === "c_ectoplasm" || key === "c_hex") {
        if (editionlessJokerSortIds(run).length === 0) {
            return { ok: false, reason: "Needs an editionless Joker" };
        }
        return { ok: true };
    }
    if (key === "c_ankh") {
        if (run.jokers.length === 0 || run.jokerSlots <= 1) return { ok: false, reason: "Needs Joker & >1 slot" };
        if (run.jokers.length >= run.jokerSlots) return { ok: false, reason: "Joker slots full" };
        return { ok: true };
    }
    if (key === "c_aura") {
        if (!isTargetingState(run) || tList.length !== 1 || run.hand[tList[0]].edition) {
            return { ok: false, reason: "Select 1 editionless card" };
        }
        return { ok: true };
    }
    if (key === "c_fool") {
        if (!run.consumables.some((c) => c.id === "c_fool") && run.consumables.length >= run.consumableSlots) {
            return { ok: false, reason: "No consumable slot" };
        }
        if (!run.lastTarotPlanet || run.lastTarotPlanet === "c_fool") {
            return { ok: false, reason: "No Tarot/Planet to copy" };
        }
        return { ok: true };
    }
    if (key === "c_judgement" || key === "c_soul" || key === "c_wraith") {
        if (run.jokers.length >= run.jokerSlots) return { ok: false, reason: "Joker slots full" };
        return { ok: true };
    }
    if (meta.maxHighlighted > 0) {
        if (!isTargetingState(run)) return { ok: false, reason: "No hand to target" };
        const modNum = Math.min(5, meta.maxHighlighted);
        const minNum = Math.max(1, meta.minHighlighted);
        if (tList.length < minNum || tList.length > modNum) {
            return { ok: false, reason: "Select " + (minNum === modNum ? minNum : minNum + "-" + modNum) + " card(s)" };
        }
        return { ok: true };
    }
    if (
        key === "c_familiar" ||
        key === "c_grim" ||
        key === "c_incantation" ||
        key === "c_immolate" ||
        key === "c_sigil" ||
        key === "c_ouija"
    ) {
        if (!isTargetingState(run) || run.hand.length <= 1) {
            return { ok: false, reason: "Needs 2+ cards in hand" };
        }
        return { ok: true };
    }
    return { ok: false, reason: "Cannot use here" };
}
function consumableHasAnyUse(run, key) {
    if (canUseConsumable(run, key, []).ok) return true;
    const meta = CONSUMABLE_BY_ID[key];
    if (!meta) return false;
    if (key === "c_aura") {
        return isTargetingState(run) && run.hand.some((c) => !c.edition);
    }
    if (meta.maxHighlighted > 0) {
        const minNum = Math.max(1, meta.minHighlighted);
        return isTargetingState(run) && run.hand.length >= minNum;
    }
    return false;
}
const CHAR_TO_SUIT = { S: "Spades", H: "Hearts", D: "Diamonds", C: "Clubs" };
const CHAR_TO_RANK = {
    2: 2,
    3: 3,
    4: 4,
    5: 5,
    6: 6,
    7: 7,
    8: 8,
    9: 9,
    T: 10,
    J: 11,
    Q: 12,
    K: 13,
    A: 14,
};
function destroyAndCreate(run, extra, kind) {
    const ids = run.hand.map((c) => c.sortId).sort((a, b) => a - b);
    const sid = ids[elementIndex(run.rng, "random_destroy", ids.length)];
    const pos = run.hand.findIndex((c) => c.sortId === sid);
    if (pos !== -1) {
        const removed = run.hand.splice(pos, 1)[0];
        run.destroyedCards.push(removed);
    }
    const cenPool = ENHANCED_POOL.filter((k) => k !== "m_stone");
    for (let i = 0; i < extra; i++) {
        let rankChar = "A";
        let suitChar = "S";
        if (kind === "Familiar") {
            rankChar = ["J", "Q", "K"][elementIndex(run.rng, "familiar_create", 3)];
            suitChar = ["S", "H", "D", "C"][elementIndex(run.rng, "familiar_create", 4)];
        } else if (kind === "Grim") {
            rankChar = "A";
            suitChar = ["S", "H", "D", "C"][elementIndex(run.rng, "grim_create", 4)];
        } else {
            rankChar = ["2", "3", "4", "5", "6", "7", "8", "9", "T"][elementIndex(run.rng, "incantation_create", 9)];
            suitChar = ["S", "H", "D", "C"][elementIndex(run.rng, "incantation_create", 4)];
        }
        const cen = cenPool[elementIndex(run.rng, "spe_card", cenPool.length)];
        run.playingCardCounter += 1;
        const sortId = run.nextSortId();
        const card = makeCard(CHAR_TO_RANK[rankChar], CHAR_TO_SUIT[suitChar], sortId, { enhancement: cen });
        run.hand.push(card);
    }
    applyPlayingCardsAdded(run.jokers, extra);
}
function useConsumableKey(run, key, targets, helpers) {
    const meta = CONSUMABLE_BY_ID[key];
    const set = meta.set;
    const tList = targets || [];
    let hangedGlass = 0;
    run.consumableUsage[key] = (run.consumableUsage[key] || 0) + 1;
    if (set === "Tarot") run.tarotsUsed += 1;
    let msg = "";
    if (key === "c_magician") {
        tList.forEach((i) => {
            run.hand[i].enhancement = "m_lucky";
        });
    } else if (key === "c_empress") {
        tList.forEach((i) => {
            run.hand[i].enhancement = "m_mult";
        });
    } else if (key === "c_heirophant") {
        tList.forEach((i) => {
            run.hand[i].enhancement = "m_bonus";
        });
    } else if (key === "c_lovers") {
        tList.forEach((i) => {
            run.hand[i].enhancement = "m_wild";
        });
    } else if (key === "c_chariot") {
        tList.forEach((i) => {
            run.hand[i].enhancement = "m_steel";
        });
    } else if (key === "c_justice") {
        tList.forEach((i) => {
            run.hand[i].enhancement = "m_glass";
        });
    } else if (key === "c_devil") {
        tList.forEach((i) => {
            run.hand[i].enhancement = "m_gold";
        });
    } else if (key === "c_tower") {
        tList.forEach((i) => {
            run.hand[i].enhancement = "m_stone";
        });
    } else if (key === "c_death") {
        let right = tList[0];
        for (let i = 1; i < tList.length; i++) if (tList[i] > right) right = tList[i];
        const src = run.hand[right];
        for (let i = 0; i < tList.length; i++) {
            const idx = tList[i];
            if (idx === right) continue;
            const dst = run.hand[idx];
            changeCardRank(dst, src.rank);
            changeCardSuit(dst, src.suit);
            dst.enhancement = src.enhancement;
            dst.edition = src.edition;
            dst.seal = src.seal;
            dst.permaBonus = src.permaBonus;
        }
    } else if (key === "c_strength") {
        for (let i = 0; i < tList.length; i++) {
            const c = run.hand[tList[i]];
            const nextRank = c.rank === 14 ? 2 : Math.min(14, c.rank + 1);
            changeCardRank(c, nextRank);
        }
    } else if (key === "c_star") {
        tList.forEach((i) => changeCardSuit(run.hand[i], "Diamonds"));
    } else if (key === "c_moon") {
        tList.forEach((i) => changeCardSuit(run.hand[i], "Clubs"));
    } else if (key === "c_sun") {
        tList.forEach((i) => changeCardSuit(run.hand[i], "Hearts"));
    } else if (key === "c_world") {
        tList.forEach((i) => changeCardSuit(run.hand[i], "Spades"));
    } else if (key === "c_talisman") {
        run.hand[tList[0]].seal = "Gold";
    } else if (key === "c_deja_vu") {
        run.hand[tList[0]].seal = "Red";
    } else if (key === "c_trance") {
        run.hand[tList[0]].seal = "Blue";
    } else if (key === "c_medium") {
        run.hand[tList[0]].seal = "Purple";
    } else if (key === "c_aura") {
        run.hand[tList[0]].edition = (
            pollEdition(run.rng, "aura", 1.0, true, true, run.editionRate)
        );
    } else if (key === "c_sigil") {
        const suit = CHAR_TO_SUIT[["S", "H", "D", "C"][elementIndex(run.rng, "sigil", 4)]];
        run.hand.forEach((c) => changeCardSuit(c, suit));
    } else if (key === "c_ouija") {
        const rChar = ["2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K", "A"][
            elementIndex(run.rng, "ouija", 13)
        ];
        const rId = CHAR_TO_RANK[rChar];
        run.hand.forEach((c) => changeCardRank(c, rId));
        run.handSize -= 1;
    } else if (key === "c_cryptid") {
        const src = run.hand[tList[0]];
        for (let i = 0; i < 2; i++) {
            run.playingCardCounter += 1;
            const copy = cloneCardFreshCopy(src, run.nextSortId());
            run.hand.push(copy);
        }
        applyPlayingCardsAdded(run.jokers, 2);
    } else if (key === "c_hanged_man") {
        const sorted = tList.slice().sort((a, b) => a - b);
        for (let i = 0; i < sorted.length; i++) {
            if (run.hand[sorted[i]].enhancement === "m_glass") hangedGlass++;
        }
        for (let i = sorted.length - 1; i >= 0; i--) {
            const rem = run.hand.splice(sorted[i], 1)[0];
            run.destroyedCards.push(rem);
        }
    } else if (key === "c_familiar") {
        destroyAndCreate(run, 3, "Familiar");
    } else if (key === "c_grim") {
        destroyAndCreate(run, 2, "Grim");
    } else if (key === "c_incantation") {
        destroyAndCreate(run, 4, "Incantation");
    } else if (key === "c_immolate") {
        const temp = run.hand.slice();
        run.rng.pseudoshuffle(temp, "immolate");
        const n = Math.min(5, temp.length);
        for (let i = 0; i < n; i++) {
            const pos = run.hand.findIndex((c) => c.sortId === temp[i].sortId);
            if (pos !== -1) {
                const rem = run.hand.splice(pos, 1)[0];
                run.destroyedCards.push(rem);
            }
        }
        run.dollars += 20;
    } else if (key === "c_hermit") {
        run.dollars += Math.max(0, Math.min(20, run.dollars));
    } else if (key === "c_temperance") {
        let sum = 0;
        for (let i = 0; i < run.jokers.length; i++) sum += helpers.jokerSellValue(run.jokers[i]);
        run.dollars += Math.min(50, sum);
    } else if (key === "c_fool") {
        if (run.consumables.length < run.consumableSlots && run.lastTarotPlanet) {
            helpers.addConsumable(run.lastTarotPlanet);
        }
    } else if (key === "c_emperor" || key === "c_high_priestess") {
        const cset = key === "c_emperor" ? "Tarot" : "Planet";
        const app = key === "c_emperor" ? "emp" : "pri";
        const n = Math.min(2, Math.max(0, run.consumableSlots - run.consumables.length));
        for (let i = 0; i < n; i++) {
            if (run.consumables.length < run.consumableSlots) {
                const k = helpers.createConsumableKey(cset, app, false);
                helpers.addConsumable(k);
            }
        }
    } else if (key === "c_judgement") {
        const j = helpers.createJoker(null, false, "jud", "Direct");
        helpers.addJoker(j);
    } else if (key === "c_soul") {
        const j = helpers.createJoker(null, true, "sou", "Direct");
        helpers.addJoker(j);
    } else if (key === "c_wraith") {
        const j = helpers.createJoker(0.99, false, "wra", "Direct");
        helpers.addJoker(j);
        run.dollars = 0;
    } else if (key === "c_ankh") {
        const ids = run.jokers.map((j) => j.sortId).sort((a, b) => a - b);
        const pickSid = ids[elementIndex(run.rng, "ankh_choice", ids.length)];
        const chosen = run.jokers.find((j) => j.sortId === pickSid);
        for (let i = run.jokers.length - 1; i >= 0; i--) {
            if (run.jokers[i].sortId !== pickSid && !run.jokers[i].eternal) {
                helpers.removeJokerAt(i);
            }
        }
        if (chosen) {
            if (chosen.id === "j_todo_list") {
                rollToDoHand(run.rng, run.hands, null);
            }
            const copy = Object.assign({}, chosen, {
                sortId: run.nextSortId(),
                uid: 0,
                edition: chosen.edition === "negative" ? null : chosen.edition,
                debuffed: chosen.perishTally === 0,
                flipped: false,
                state: Object.assign({}, chosen.state),
            });
            copy.uid = copy.sortId;
            helpers.addUsed(copy.id);
            helpers.addCopiedJoker(copy);
        }
    } else if (key === "c_wheel_of_fortune") {
        if (run.rng.random("wheel_of_fortune") < run.probNormal / 4.0) {
            const pool = editionlessJokerSortIds(run).sort((a, b) => a - b);
            const sid = pool[elementIndex(run.rng, "wheel_of_fortune", pool.length)];
            const ed = pollEdition(run.rng, "wheel_of_fortune", 1.0, true, true, run.editionRate);
            const target = run.jokers.find((j) => j.sortId === sid);
            if (target) target.edition = ed;
            msg = ed ? "Edition: " + ed + "!" : "Nope!";
        } else {
            msg = "Nope!";
        }
    } else if (key === "c_ectoplasm") {
        const pool = editionlessJokerSortIds(run).sort((a, b) => a - b);
        const sid = pool[elementIndex(run.rng, "ectoplasm", pool.length)];
        const target = run.jokers.find((j) => j.sortId === sid);
        if (target) target.edition = "negative";
        run.jokerSlots += 1;
        run.handSize -= run.ectoMinus;
        run.ectoMinus += 1;
    } else if (key === "c_hex") {
        const pool = editionlessJokerSortIds(run).sort((a, b) => a - b);
        const sid = pool[elementIndex(run.rng, "hex", pool.length)];
        const target = run.jokers.find((j) => j.sortId === sid);
        if (target) target.edition = "polychrome";
        for (let i = run.jokers.length - 1; i >= 0; i--) {
            if (run.jokers[i].sortId !== sid && !run.jokers[i].eternal) {
                helpers.removeJokerAt(i);
            }
        }
    } else if (key === "c_black_hole") {
        for (let i = 0; i < HAND_LIST.length; i++) {
            levelUpHand(run.hands, HAND_LIST[i], 1);
        }
    } else if (set === "Planet") {
        const ht = handForPlanet(key);
        if (ht) levelUpHand(run.hands, ht, 1);
    }
    if (set === "Tarot" || set === "Planet") {
        run.lastTarotPlanet = key;
    }
    for (let i = 0; i < run.jokers.length; i++) {
        const res = helpers.resolveEffective(i);
        if (!res || res.blueprint) continue;
        const j = run.jokers[res.idx];
        if (j.id === "j_constellation" && set === "Planet") {
            j.state.xMult += 0.1;
        } else if (j.id === "j_glass" && key === "c_hanged_man" && hangedGlass > 0) {
            j.state.xMult += 0.75 * hangedGlass;
        }
    }
    return { ok: true, msg };
}

// ---- src/engine/shop.js ----
function baseCenterCost(key) {
    if (JOKER_BY_ID[key]) return JOKER_BY_ID[key].cost;
    if (CONSUMABLE_BY_ID[key]) return CONSUMABLE_BY_ID[key].cost;
    if (VOUCHER_BY_ID[key]) return VOUCHER_BY_ID[key].cost;
    if (BOOSTER_BY_ID[key]) return BOOSTER_BY_ID[key].cost;
    return 1;
}
function createConsumableKey(run, set, append, soulable) {
    let forced = null;
    if (soulable) {
        const soulKey = "soul_" + set + run.ante;
        if (
            (set === "Tarot" || set === "Spectral") &&
            !(run.bannedKeys && run.bannedKeys["c_soul"]) &&
            !run.usedKeys["c_soul"] &&
            run.rng.random(soulKey) > 0.997
        ) {
            forced = "c_soul";
        }
        if (
            (set === "Planet" || set === "Spectral") &&
            !(run.bannedKeys && run.bannedKeys["c_black_hole"]) &&
            !run.usedKeys["c_black_hole"] &&
            run.rng.random(soulKey) > 0.997
        ) {
            forced = "c_black_hole";
        }
    }
    if (forced) return forced;
    return rollFromPool(run, { type: "Consumable", set, append });
}
function createJokerForRun(run, rarity, legendary, append, area) {
    const key = rollFromPool(run, { type: "Joker", rarity, legendary, append });
    const meta = JOKER_BY_ID[key];
    const sortId = run.nextSortId();
    run.addUsed(key);
    let toDoHand = "High Card";
    if (key === "j_todo_list") {
        toDoHand = rollToDoHand(run.rng, run.hands, null, sortId);
    }
    let eternal = false;
    let perishTally = null;
    let rental = false;
    if (area === "Shop" || area === "Pack") {
        const pollKey = (area === "Pack" ? "packetper" : "etperpoll") + run.ante;
        const rentalKey = (area === "Pack" ? "packssjr" : "ssjr") + run.ante;
        const mods = getStakeModifiers(run.stakeLevel);
        const poll = run.rng.random(pollKey);
        if (mods.eternalsInShop && poll > 0.7) {
            eternal = meta.eternalCompat;
        } else if (mods.perishablesInShop && poll > 0.4 && poll <= 0.7 && meta.perishableCompat) {
            perishTally = PERISHABLE_ROUNDS;
        }
        if (mods.rentalsInShop && run.rng.random(rentalKey) > 0.7) {
            rental = true;
        }
    }
    if (run.challengeRules && run.challengeRules.allEternal && meta.eternalCompat) {
        eternal = true;
        perishTally = null;
    }
    const edition = pollEdition(run.rng, "edi" + append + run.ante, 1.0, false, false, run.editionRate);
    return createJokerInstance(key, sortId, {
        edition,
        eternal,
        perishTally,
        rental,
        handsAtCreate: run.handsPlayedTotal,
        toDoHand,
    });
}
function createConsumableInstance(run, key) {
    const meta = CONSUMABLE_BY_ID[key];
    const sortId = run.nextSortId();
    run.addUsed(key);
    return {
        uid: sortId,
        sortId: sortId,
        id: meta.id,
        name: meta.name,
        set: meta.set,
        cost: meta.cost,
        gx: meta.gx,
        gy: meta.gy,
        handType: meta.handType || null,
        negative: false,
        extraValue: 0,
    };
}
function nextVoucherKey(run, fromTag) {
    const res = getCurrentPool(run, { type: "Voucher" });
    return poolDraw(run.rng, res.pool, fromTag ? "Voucher_fromtag" : res.poolKey);
}
function nextTagKey(run) {
    if (run.forcedTag) return run.forcedTag;
    return rollFromPool(run, { type: "Tag" });
}
function calculateRerollCost(run, skipIncrement) {
    if (run.freeRerolls < 0) run.freeRerolls = 0;
    if (run.freeRerolls > 0) {
        run.rerollCost = 0;
        return;
    }
    if (!skipIncrement) run.rerollCostIncrease += 1;
    const base =
        run.tempRerollCost !== null && run.tempRerollCost !== undefined ? run.tempRerollCost : run.baseRerollCost;
    run.rerollCost = base + run.rerollCostIncrease;
}
function shopItemCost(run, item) {
    if (item.shopType === "Consumable" && run.astronomerOwned()) {
        const m = CONSUMABLE_BY_ID[item.item.id];
        if (m && m.set === "Planet") return 0;
    }
    if (item.shopType === "Joker" && item.item.rental) {
        return item.couponed ? 0 : 1;
    }
    let base = 1;
    let ed = null;
    if (item.shopType === "Joker") {
        base = JOKER_BY_ID[item.item.id].cost;
        ed = item.item.edition;
    } else if (item.shopType === "Consumable") {
        base = baseCenterCost(item.item.id);
    } else if (item.shopType === "PlayingCard") {
        base = 1;
        ed = item.item.edition;
    }
    const basePrice = itemBuyCost(base, ed, run.discountPercent, item.couponed);
    if (run.challengeRules && run.challengeRules.inflation && !item.couponed) {
        return basePrice + (run.inflationCount || 0);
    }
    return basePrice;
}
function voucherCost(run, key) {
    const basePrice = itemBuyCost(baseCenterCost(key), null, run.discountPercent, false);
    return run.challengeRules && run.challengeRules.inflation ? basePrice + (run.inflationCount || 0) : basePrice;
}
function packCost(run, offer) {
    if (run.astronomerOwned() && offer.id.indexOf("p_celestial") === 0) return 0;
    const basePrice = itemBuyCost(baseCenterCost(offer.id), null, run.discountPercent, offer.couponed);
    if (run.challengeRules && run.challengeRules.inflation && !offer.couponed) {
        return basePrice + (run.inflationCount || 0);
    }
    return basePrice;
}
function consumableSellValue(run, c) {
    if (run.astronomerOwned()) {
        const m = CONSUMABLE_BY_ID[c.id];
        if (m && m.set === "Planet") return 1 + (c.extraValue || 0);
    }
    return itemSellCost(baseCenterCost(c.id), null, run.discountPercent, c.extraValue || 0);
}
function addTag(run, key, orbitalHand) {
    let copies = 0;
    if (key !== "tag_double") {
        const kept = [];
        for (let i = 0; i < run.tags.length; i++) {
            if (run.tags[i].id === "tag_double") copies++;
            else kept.push(run.tags[i]);
        }
        run.tags = kept;
    }
    run.tags.push({ id: key, orbitalHand: orbitalHand || null });
    for (let i = 0; i < copies; i++) {
        run.tags.push({ id: key, orbitalHand: orbitalHand || null });
    }
}
function applyTags(run, ctxName) {
    let i = 0;
    while (i < run.tags.length) {
        const tag = run.tags[i];
        if (applyOneTag(run, tag, ctxName)) {
            run.tags.splice(i, 1);
        } else {
            i++;
        }
    }
}
function applyOneTag(run, tag, ctxName) {
    if (ctxName === "Immediate") {
        if (tag.id === "tag_top_up") {
            for (let k = 0; k < 2; k++) {
                if (run.jokers.length < run.jokerSlots) {
                    const j = createJokerForRun(run, 0.0, false, "top", "Direct");
                    run.addJoker(j);
                }
            }
            return true;
        }
        if (tag.id === "tag_skip") {
            run.dollars += 5 * run.skips;
            return true;
        }
        if (tag.id === "tag_garbage") {
            run.dollars += run.unusedDiscards;
            return true;
        }
        if (tag.id === "tag_handy") {
            run.dollars += run.handsPlayedTotal;
            return true;
        }
        if (tag.id === "tag_economy") {
            run.dollars += Math.max(0, Math.min(40, run.dollars));
            return true;
        }
        if (tag.id === "tag_orbital") {
            if (tag.orbitalHand) run.levelUpHand(tag.orbitalHand, 3);
            return true;
        }
    } else if (ctxName === "RoundStartBonus" && tag.id === "tag_juggle") {
        run.handSize += 3;
        run.tempHandsize = (run.tempHandsize || 0) + 3;
        return true;
    } else if (ctxName === "ShopStart" && tag.id === "tag_d_six") {
        if (!run.shopD6ed) {
            run.shopD6ed = true;
            run.tempRerollCost = 0;
            calculateRerollCost(run, true);
            return true;
        }
    } else if (ctxName === "VoucherAdd" && tag.id === "tag_voucher") {
        const key = nextVoucherKey(run, true);
        const sortId = run.nextSortId();
        run.addUsed(key);
        if (run.shop) {
            run.shop.vouchers.push({ id: key, sortId, shopVoucher: false });
        }
        return true;
    } else if (ctxName === "ShopFinalPass" && tag.id === "tag_coupon" && !run.shopFree) {
        run.shopFree = true;
        if (run.shop) {
            run.shop.jokers.forEach((it) => {
                it.couponed = true;
            });
            run.shop.packs.forEach((p) => {
                p.couponed = true;
            });
        }
        return true;
    }
    return false;
}
function applyNewBlindChoiceTags(run) {
    while (true) {
        const pos = run.tags.findIndex(
            (t) =>
                t.id === "tag_charm" ||
                t.id === "tag_meteor" ||
                t.id === "tag_ethereal" ||
                t.id === "tag_standard" ||
                t.id === "tag_buffoon" ||
                t.id === "tag_boss"
        );
        if (pos === -1) return;
        const tag = run.tags.splice(pos, 1)[0];
        if (tag.id === "tag_charm") {
            openPackKey(run, "p_arcana_mega_1", "BLIND_SELECT");
            return;
        }
        if (tag.id === "tag_meteor") {
            openPackKey(run, "p_celestial_mega_1", "BLIND_SELECT");
            return;
        }
        if (tag.id === "tag_ethereal") {
            openPackKey(run, "p_spectral_normal_1", "BLIND_SELECT");
            return;
        }
        if (tag.id === "tag_standard") {
            openPackKey(run, "p_standard_mega_1", "BLIND_SELECT");
            return;
        }
        if (tag.id === "tag_buffoon") {
            openPackKey(run, "p_buffoon_mega_1", "BLIND_SELECT");
            return;
        }
        if (tag.id === "tag_boss") {
            run.bossRerolled = true;
            run.bossChoice = getNewBoss(run.rng, run.bossesUsed, run.ante, 8, run.bannedKeys);
        }
    }
}
function modifyTagsForItem(run, item) {
    if (item.shopType !== "Joker") return;
    const j = item.item;
    if (j.edition) return;
    const pos = run.tags.findIndex(
        (t) => t.id === "tag_foil" || t.id === "tag_holo" || t.id === "tag_polychrome" || t.id === "tag_negative"
    );
    if (pos === -1) return;
    const tag = run.tags.splice(pos, 1)[0];
    if (tag.id === "tag_foil") j.edition = "foil";
    else if (tag.id === "tag_holo") j.edition = "holo";
    else if (tag.id === "tag_polychrome") j.edition = "polychrome";
    else if (tag.id === "tag_negative") j.edition = "negative";
    item.couponed = true;
}
function createCardForShop(run) {
    const tagPos = run.tags.findIndex((t) => t.id === "tag_uncommon" || t.id === "tag_rare");
    if (tagPos !== -1) {
        const tag = run.tags.splice(tagPos, 1)[0];
        let forced = null;
        if (tag.id === "tag_rare") {
            const ownedRares = Object.create(null);
            for (let i = 0; i < run.jokers.length; i++) {
                if (run.jokers[i].rarity === 3) ownedRares[run.jokers[i].id] = true;
            }
            const totalRares = JOKER_DEFS.filter((m) => m.rarity === 3).length;
            if (Object.keys(ownedRares).length < totalRares) {
                forced = createJokerForRun(run, 1.0, false, "rta", "Shop");
            }
        } else {
            forced = createJokerForRun(run, 0.9, false, "uta", "Shop");
        }
        if (forced) {
            const item = { shopType: "Joker", item: forced, couponed: true };
            modifyTagsForItem(run, item);
            return item;
        }
    }
    const jokerRate = run.challengeRules && run.challengeRules.noShopJokers ? 0 : run.jokerRate;
    const rates = [jokerRate, run.tarotRate, run.planetRate, run.playingCardRate, run.spectralRate];
    const totalRate = rates[0] + rates[1] + rates[2] + rates[3] + rates[4];
    const polledRate = run.rng.random("cdt" + run.ante) * totalRate;
    const playingCardEnhanced = !!run.usedVouchers["v_illusion"] && run.rng.random("illusion") > 0.6;
    let checkRate = 0.0;
    let chosen = 0;
    for (let i = 0; i < rates.length; i++) {
        if (polledRate > checkRate && polledRate <= checkRate + rates[i]) {
            chosen = i;
            break;
        }
        checkRate += rates[i];
    }
    if (chosen === 0) {
        return { shopType: "Joker", item: createJokerForRun(run, null, false, "sho", "Shop"), couponed: false };
    }
    if (chosen === 1 || chosen === 2 || chosen === 4) {
        const set = chosen === 1 ? "Tarot" : chosen === 2 ? "Planet" : "Spectral";
        const key = createConsumableKey(run, set, "sho", false);
        return { shopType: "Consumable", item: createConsumableInstance(run, key), couponed: false };
    }
    const enh = playingCardEnhanced
        ? (rollFromPool(run, { type: "Enhanced", append: "sho" }))
        : null;
    const fIdx = elementIndex(run.rng, "frontsho" + run.ante, 52);
    const front = cardFrontFromIndex(fIdx);
    const sortId = run.nextSortId();
    let ed = null;
    if (run.usedVouchers["v_illusion"] && run.rng.random("illusion") > 0.8) {
        const poll = run.rng.random("illusion");
        if (poll > 1.0 - 0.15) ed = "polychrome";
        else if (poll > 0.5) ed = "holo";
        else ed = "foil";
    }
    const card = makeCard(front.rank, front.suit, sortId, { enhancement: enh, edition: ed });
    return { shopType: "PlayingCard", item: card, couponed: false };
}
function generateShop(run) {
    applyTags(run, "ShopStart");
    run.shop = { jokers: [], vouchers: [], packs: [] };
    for (let i = 0; i < run.shopJokerMax; i++) {
        run.shop.jokers.push(createCardForShop(run));
    }
    for (let i = 0; i < run.shop.jokers.length; i++) {
        modifyTagsForItem(run, run.shop.jokers[i]);
    }
    if (run.currentVoucher) {
        const sortId = run.nextSortId();
        run.addUsed(run.currentVoucher);
        run.shop.vouchers.push({ id: run.currentVoucher, sortId, shopVoucher: true });
    }
    for (let i = 0; i < 2; i++) {
        let key;
        if (!run.firstShopBuffoon && !(run.bannedKeys && run.bannedKeys["p_buffoon_normal_1"])) {
            run.firstShopBuffoon = true;
            key = "p_buffoon_normal_1";
        } else {
            run.firstShopBuffoon = true;
            key = getPackRoll(run.rng, "shop_pack", run.ante, run.bannedKeys).id;
        }
        const meta = BOOSTER_BY_ID[key];
        run.shop.packs.push({
            id: key,
            name: meta.name,
            kind: meta.kind,
            cards: meta.cards,
            choose: meta.choose,
            gx: meta.gx,
            gy: meta.gy,
            sortId: run.nextSortId(),
            used: false,
            couponed: false,
        });
    }
    applyTags(run, "VoucherAdd");
    applyTags(run, "ShopFinalPass");
}
function removeShopItemUsed(run, item) {
    if (item.shopType === "Joker") run.removeUsed(item.item.id);
    else if (item.shopType === "Consumable") run.removeUsed(item.item.id);
}
function rerollShop(run) {
    if (run.state !== "SHOP" || !run.shop) return { ok: false, error: "Wrong state" };
    if (!run.canRerollShop()) return { ok: false, error: "Not enough money" };
    if (run.rerollCost > 0) run.dollars -= run.rerollCost;
    const finalFree = run.freeRerolls > 0;
    run.freeRerolls = Math.max(0, run.freeRerolls - 1);
    calculateRerollCost(run, finalFree);
    for (let i = 0; i < run.jokers.length; i++) {
        const res = resolveEffectiveJoker(run.jokers, i);
        if (!res || res.blueprint) continue;
        if (run.jokers[res.idx].id === "j_flash") run.jokers[res.idx].state.mult += 2;
    }
    const old = run.shop.jokers;
    for (let i = 0; i < old.length; i++) removeShopItemUsed(run, old[i]);
    run.shop.jokers = [];
    for (let i = 0; i < run.shopJokerMax; i++) {
        run.shop.jokers.push(createCardForShop(run));
    }
    for (let i = 0; i < run.shop.jokers.length; i++) {
        modifyTagsForItem(run, run.shop.jokers[i]);
    }
    if (run.emitEvent) run.emitEvent("reroll", {});
    return { ok: true };
}
function buyShopItem(run, slot, andUse, targets) {
    if (run.state !== "SHOP" || !run.shop) return { ok: false, error: "Wrong state" };
    const item = run.shop.jokers[slot];
    if (!item) return { ok: false, error: "Invalid slot" };
    const cost = shopItemCost(run, item);
    if (!run.affordable(cost)) return { ok: false, error: "Not enough money" };
    if (andUse) {
        if (item.shopType !== "Consumable") return { ok: false, error: "Not a consumable" };
        const check = canUseConsumable(run, item.item.id, targets || []);
        if (!check.ok) return { ok: false, error: check.reason };
    } else {
        if (item.shopType === "Joker") {
            const extra = item.item.edition === "negative" ? 1 : 0;
            if (run.jokers.length >= run.jokerSlots + extra) return { ok: false, error: "Joker slots full" };
        } else if (item.shopType === "Consumable") {
            if (run.consumables.length >= run.consumableSlots) return { ok: false, error: "Consumable slots full" };
        }
    }
    run.shop.jokers.splice(slot, 1);
    if (run.challengeRules && run.challengeRules.inflation) run.inflationCount += 1;
    let outRes = { ok: true };
    if (item.shopType === "PlayingCard") {
        run.playingCardCounter += 1;
        run.deck.unshift(item.item);
        applyPlayingCardsAdded(run.jokers, 1);
        if (cost !== 0) run.dollars -= cost;
        if (run.emitEvent) run.emitEvent("playing_card_bought", { card: item.item, cost });
    } else if (item.shopType === "Joker") {
        run.addJoker(item.item);
        if (cost !== 0) run.dollars -= cost;
        if (run.emitEvent) run.emitEvent("discover", { key: item.item.id, kind: "Joker" });
        if (run.emitEvent) run.emitEvent("modify_jokers", {});
    } else if (item.shopType === "Consumable") {
        const meta = CONSUMABLE_BY_ID[item.item.id];
        if (run.emitEvent) {
            run.emitEvent("discover", { key: item.item.id, kind: meta ? meta.set : "Consumable" });
            if (meta && meta.set === "Tarot") run.emitEvent("tarot_bought", { key: item.item.id });
            else if (meta && meta.set === "Planet") run.emitEvent("planet_bought", { key: item.item.id });
        }
        if (andUse) {
            run.dollars -= cost;
            outRes = run.useConsumableKeyDirect(item.item.id, targets || []);
            run.removeUsed(item.item.id);
            if (run.emitEvent) {
                run.emitEvent("consumable_used", { key: item.item.id, set: meta ? meta.set : "Consumable" });
                run.emitEvent("modify_deck", {});
                run.emitEvent("modify_jokers", {});
            }
        } else {
            run.consumables.push(item.item);
            if (cost !== 0) run.dollars -= cost;
        }
    }
    if (run.emitEvent && cost > 0) run.emitEvent("dollars_spent", { amount: cost });
    return outRes;
}
function redeemVoucher(run, slot) {
    if (run.state !== "SHOP" || !run.shop) return { ok: false, error: "Wrong state" };
    const offer = run.shop.vouchers[slot];
    if (!offer) return { ok: false, error: "Invalid slot" };
    const cost = voucherCost(run, offer.id);
    if (run.dollars - run.bankruptAt < cost) return { ok: false, error: "Not enough money" };
    run.shop.vouchers.splice(slot, 1);
    run.removeUsed(offer.id);
    run.usedVouchers[offer.id] = true;
    run.dollars -= cost;
    if (run.challengeRules && run.challengeRules.inflation) run.inflationCount += 1;
    if (offer.shopVoucher) run.currentVoucher = null;
    run.applyVoucher(offer.id);
    if (run.emitEvent) {
        if (cost > 0) run.emitEvent("dollars_spent", { amount: cost });
        run.emitEvent("discover", { key: offer.id, kind: "Voucher" });
        run.emitEvent("redeem_voucher", { key: offer.id });
    }
    return { ok: true };
}
function applyVoucherEffect(run, key) {
    if (key === "v_overstock_norm" || key === "v_overstock_plus") {
        run.shopJokerMax += 1;
        if (run.shop) {
            const need = Math.max(0, run.shopJokerMax - run.shop.jokers.length);
            for (let i = 0; i < need; i++) {
                const it = createCardForShop(run);
                run.shop.jokers.push(it);
                modifyTagsForItem(run, it);
            }
        }
    } else if (key === "v_tarot_merchant") run.tarotRate = 9.6;
    else if (key === "v_tarot_tycoon") run.tarotRate = 32.0;
    else if (key === "v_planet_merchant") run.planetRate = 9.6;
    else if (key === "v_planet_tycoon") run.planetRate = 32.0;
    else if (key === "v_hone") run.editionRate = 2.0;
    else if (key === "v_glow_up") run.editionRate = 4.0;
    else if (key === "v_magic_trick" || key === "v_illusion") run.playingCardRate = 4.0;
    else if (key === "v_crystal_ball") run.consumableSlots += 1;
    else if (key === "v_clearance_sale") run.discountPercent = 25;
    else if (key === "v_liquidation") run.discountPercent = 50;
    else if (key === "v_reroll_surplus" || key === "v_reroll_glut") {
        run.baseRerollCost -= 2;
        run.rerollCost = Math.max(0, run.rerollCost - 2);
    } else if (key === "v_seed_money") run.interestCap = 50;
    else if (key === "v_money_tree") run.interestCap = 100;
    else if (key === "v_grabber" || key === "v_nacho_tong") {
        run.roundResetsHands += 1;
        run.handsLeft += 1;
    } else if (key === "v_paint_brush" || key === "v_palette") {
        run.handSize += 1;
    } else if (key === "v_wasteful" || key === "v_recyclomancy") {
        run.roundResetsDiscards += 1;
        run.discardsLeft += 1;
    } else if (key === "v_antimatter") {
        run.jokerSlots += 1;
    } else if (key === "v_hieroglyph" || key === "v_petroglyph") {
        run.ante -= 1;
        run.blindAnte -= 1;
        if (key === "v_hieroglyph") {
            run.roundResetsHands -= 1;
            run.handsLeft -= 1;
        } else {
            run.roundResetsDiscards -= 1;
            run.discardsLeft -= 1;
        }
    }
}
function buyPack(run, slot) {
    if (run.state !== "SHOP" || !run.shop) return { ok: false, error: "Wrong state" };
    const offer = run.shop.packs[slot];
    if (!offer || offer.used) return { ok: false, error: "Pack unavailable" };
    const cost = packCost(run, offer);
    if (!run.affordable(cost)) return { ok: false, error: "Not enough money" };
    offer.used = true;
    if (run.challengeRules && run.challengeRules.inflation) run.inflationCount += 1;
    if (cost > 0) run.dollars -= cost;
    if (run.emitEvent && cost > 0) run.emitEvent("dollars_spent", { amount: cost });
    openPack(run, offer.id, "SHOP");
    return { ok: true };
}
function openPackKey(run, key, returnTo) {
    run.nextSortId();
    openPack(run, key, returnTo);
}
function newStandardPackCard(run) {
    const enhanced = run.rng.random("stdset" + run.ante) > 0.6;
    const enh = enhanced
        ? (rollFromPool(run, { type: "Enhanced", append: "sta" }))
        : null;
    const fIdx = elementIndex(run.rng, "frontsta" + run.ante, 52);
    const front = cardFrontFromIndex(fIdx);
    const sortId = run.nextSortId();
    const ed = (
        pollEdition(run.rng, "standard_edition" + run.ante, 2.0, true, false, run.editionRate)
    );
    let seal = null;
    const sealPoll = run.rng.random("stdseal" + run.ante);
    if (sealPoll > 1.0 - 0.02 * 10.0) {
        const sealType = run.rng.random("stdsealtype" + run.ante);
        if (sealType > 0.75) seal = "Red";
        else if (sealType > 0.5) seal = "Blue";
        else if (sealType > 0.25) seal = "Gold";
        else seal = "Purple";
    }
    return makeCard(front.rank, front.suit, sortId, { enhancement: enh, edition: ed, seal: seal });
}
function openPack(run, key, returnTo) {
    const meta = BOOSTER_BY_ID[key];
    const items = [];
    for (let i = 0; i < meta.cards; i++) {
        if (meta.kind === "Arcana") {
            let ck;
            if (run.usedVouchers["v_omen_globe"] && run.rng.random("omen_globe") > 0.8) {
                ck = createConsumableKey(run, "Spectral", "ar2", true);
            } else {
                ck = createConsumableKey(run, "Tarot", "ar1", true);
            }
            items.push({ packType: "Consumable", item: createConsumableInstance(run, ck) });
        } else if (meta.kind === "Celestial") {
            let forced = null;
            if (run.usedVouchers["v_telescope"] && i === 0) {
                let best = null;
                let tally = 0;
                for (let h = 0; h < HAND_LIST.length; h++) {
                    const ht = HAND_LIST[h];
                    const row = run.hands[ht];
                    if (row.visible && row.played > tally) {
                        best = ht;
                        tally = row.played;
                    }
                }
                if (best) forced = planetForHand(best);
            }
            const ck = forced || createConsumableKey(run, "Planet", "pl1", true);
            items.push({ packType: "Consumable", item: createConsumableInstance(run, ck) });
        } else if (meta.kind === "Spectral") {
            const ck = createConsumableKey(run, "Spectral", "spe", true);
            items.push({ packType: "Consumable", item: createConsumableInstance(run, ck) });
        } else if (meta.kind === "Buffoon") {
            items.push({ packType: "Joker", item: createJokerForRun(run, null, false, "buf", "Pack") });
        } else {
            items.push({ packType: "PlayingCard", item: newStandardPackCard(run) });
        }
    }
    let haluCreates = 0;
    for (let i = 0; i < run.jokers.length; i++) {
        const res = resolveEffectiveJoker(run.jokers, i);
        if (!res) continue;
        if (
            run.jokers[res.idx].id === "j_hallucination" &&
            run.consumables.length + haluCreates < run.consumableSlots &&
            run.rng.random("halu" + run.ante) < run.probNormal / 2.0
        ) {
            haluCreates++;
        }
    }
    for (let i = 0; i < haluCreates; i++) {
        const ck = createConsumableKey(run, "Tarot", "hal", false);
        run.addConsumable(ck);
    }
    run.pack = {
        id: key,
        name: meta.name,
        kind: meta.kind,
        choicesLeft: meta.choose,
        items: items,
        returnTo: returnTo,
        handDealt: false,
    };
    run.state = "PACK_OPEN";
    if (meta.kind === "Arcana" || meta.kind === "Spectral") {
        const n = Math.min(run.deck.length, Math.max(0, run.handSize - run.hand.length));
        for (let i = 0; i < n; i++) {
            const c = run.deck.pop();
            if (c) run.hand.push(c);
        }
        sortCards(run.hand, run.handSort);
        run.pack.handDealt = true;
    }
}
function canPickPackItem(run, idx) {
    if (!run.pack || !run.pack.items[idx]) return false;
    const entry = run.pack.items[idx];
    if (entry.packType === "Joker") {
        const extra = entry.item.edition === "negative" ? 1 : 0;
        return run.jokers.length < run.jokerSlots + extra;
    }
    if (entry.packType === "Consumable") {
        return consumableHasAnyUse(run, entry.item.id);
    }
    return true;
}
function pickPackItem(run, idx, targets) {
    if (run.state !== "PACK_OPEN" || !run.pack) return { ok: false, error: "Wrong state" };
    const entry = run.pack.items[idx];
    if (!entry) return { ok: false, error: "Invalid slot" };
    const tList = targets || [];
    if (entry.packType === "Joker") {
        const extra = entry.item.edition === "negative" ? 1 : 0;
        if (run.jokers.length >= run.jokerSlots + extra) return { ok: false, error: "Joker slots full" };
    } else if (entry.packType === "Consumable") {
        const check = canUseConsumable(run, entry.item.id, tList);
        if (!check.ok) return { ok: false, error: check.reason };
    }
    run.pack.items.splice(idx, 1);
    let msg = "";
    if (entry.packType === "Joker") {
        run.addJoker(entry.item);
        if (run.emitEvent) {
            run.emitEvent("discover", { key: entry.item.id, kind: "Joker" });
            run.emitEvent("modify_jokers", {});
        }
    } else if (entry.packType === "Consumable") {
        const meta = CONSUMABLE_BY_ID[entry.item.id];
        if (run.emitEvent) run.emitEvent("discover", { key: entry.item.id, kind: meta ? meta.set : "Consumable" });
        const res = run.useConsumableKeyDirect(entry.item.id, tList);
        msg = res.msg || "";
        run.removeUsed(entry.item.id);
        if (run.emitEvent) {
            run.emitEvent("consumable_used", { key: entry.item.id, set: meta ? meta.set : "Consumable" });
            run.emitEvent("modify_deck", {});
            run.emitEvent("modify_jokers", {});
        }
    } else if (entry.packType === "PlayingCard") {
        run.playingCardCounter += 1;
        run.deck.unshift(entry.item);
        applyPlayingCardsAdded(run.jokers, 1);
        if (run.emitEvent) run.emitEvent("modify_deck", {});
    }
    if (run.pack.choicesLeft > 1 && run.pack.items.length > 0) {
        run.pack.choicesLeft -= 1;
    } else {
        finishPack(run);
    }
    return { ok: true, msg };
}
function skipPack(run) {
    if (run.state !== "PACK_OPEN" || !run.pack) return { ok: false, error: "Wrong state" };
    for (let i = 0; i < run.jokers.length; i++) {
        const res = resolveEffectiveJoker(run.jokers, i);
        if (!res || res.blueprint) continue;
        if (run.jokers[res.idx].id === "j_red_card") {
            run.jokers[res.idx].state.mult += 3;
        }
    }
    finishPack(run);
    return { ok: true };
}
function finishPack(run) {
    const pack = run.pack;
    if (!pack) return;
    run.pack = null;
    for (let i = 0; i < pack.items.length; i++) {
        const it = pack.items[i];
        if (it.packType === "Joker" || it.packType === "Consumable") {
            run.removeUsed(it.item.id);
        }
    }
    if (pack.handDealt) {
        while (run.hand.length > 0) {
            const c = run.hand.shift();
            if (c) {
                c.selected = false;
                run.deck.unshift(c);
            }
        }
    }
    if (pack.returnTo === "SHOP") {
        run.state = "SHOP";
    } else {
        run.state = "BLIND_SELECT";
        applyNewBlindChoiceTags(run);
    }
}
function leaveShop(run) {
    if (run.state !== "SHOP") return { ok: false, error: "Wrong state" };
    for (let i = 0; i < run.jokers.length; i++) {
        const res = resolveEffectiveJoker(run.jokers, i);
        if (!res) continue;
        if (run.jokers[res.idx].id === "j_perkeo" && run.consumables.length > 0) {
            const ids = run.consumables.map((c) => c.sortId).sort((a, b) => a - b);
            const pickSid = ids[elementIndex(run.rng, "perkeo", ids.length)];
            const chosen = run.consumables.find((c) => c.sortId === pickSid);
            if (chosen) {
                run.consumableSlots += 1;
                run.addUsed(chosen.id);
                const sortId = run.nextSortId();
                run.consumables.push({
                    uid: sortId,
                    sortId: sortId,
                    id: chosen.id,
                    name: chosen.name,
                    set: chosen.set,
                    cost: chosen.cost,
                    gx: chosen.gx,
                    gy: chosen.gy,
                    handType: chosen.handType,
                    negative: true,
                    extraValue: chosen.extraValue || 0,
                });
            }
        }
    }
    if (run.shop) {
        for (let i = 0; i < run.shop.jokers.length; i++) removeShopItemUsed(run, run.shop.jokers[i]);
        for (let i = 0; i < run.shop.vouchers.length; i++) run.removeUsed(run.shop.vouchers[i].id);
        run.shop = null;
    }
    run.enterBlindSelect();
    return { ok: true };
}
function sellJoker(run, idx) {
    if (run.state === "GAME_OVER" || run.state === "WON") return { ok: false, error: "Wrong state" };
    if (idx < 0 || idx >= run.jokers.length) return { ok: false, error: "Invalid slot" };
    if (run.jokers[idx].eternal) return { ok: false, error: "Eternal joker cannot be sold" };
    const res = resolveEffectiveJoker(run.jokers, idx);
    if (res) {
        const target = run.jokers[res.idx];
        if (target.id === "j_luchador") {
            if (run.activeBlind && run.activeBlind.proto.isBoss && !run.activeBlind.disabled) {
                run.disableBoss();
            }
        } else if (target.id === "j_diet_cola") {
            addTag(run, "tag_double", null);
        } else if (target.id === "j_invisible" && !res.blueprint && target.state.extra >= 2) {
            const others = run.jokers
                .filter((j) => j.sortId !== target.sortId)
                .map((j) => j.sortId)
                .sort((a, b) => a - b);
            if (others.length > 0 && run.jokers.length <= run.jokerSlots) {
                const pickSid = others[elementIndex(run.rng, "invisible", others.length)];
                const chosen = run.jokers.find((j) => j.sortId === pickSid);
                if (chosen) {
                    if (chosen.id === "j_todo_list") rollToDoHand(run.rng, run.hands, null);
                    const copy = Object.assign({}, chosen, {
                        sortId: run.nextSortId(),
                        uid: 0,
                        edition: chosen.edition === "negative" ? null : chosen.edition,
                        state: Object.assign({}, chosen.state),
                    });
                    copy.uid = copy.sortId;
                    if (copy.id === "j_invisible") copy.state.extra = 0;
                    run.addUsed(copy.id);
                    run.addCopiedJoker(copy);
                }
            }
        }
    }
    const j = run.jokers.splice(idx, 1)[0];
    run.dollars += jokerSellCost(j, run.discountPercent);
    if (j.edition === "negative") run.jokerSlots -= 1;
    if (!j.debuffed) run.jokerPassivesOff(j);
    run.removeUsed(j.id);
    if (run.activeBlind && run.activeBlind.id === "bl_final_leaf" && !run.activeBlind.disabled) {
        run.disableBoss();
    }
    run.jokerSellingCardPass();
    if (run.emitEvent) run.emitEvent("sell_card", { kind: "Joker", key: j.id });
    return { ok: true };
}
function sellConsumable(run, idx) {
    if (run.state === "GAME_OVER" || run.state === "WON") return { ok: false, error: "Wrong state" };
    if (idx < 0 || idx >= run.consumables.length) return { ok: false, error: "Invalid slot" };
    const c = run.consumables.splice(idx, 1)[0];
    run.dollars += consumableSellValue(run, c);
    if (c.negative) run.consumableSlots -= 1;
    run.removeUsed(c.id);
    run.jokerSellingCardPass();
    if (run.emitEvent) run.emitEvent("sell_card", { kind: "Consumable", key: c.id });
    return { ok: true };
}

// ---- src/engine/challenges.js ----
const CHALLENGE_DECK_DEF = {
    id: "b_challenge",
    name: "Challenge Deck",
    backGx: 0,
    backGy: 4,
    config: {},
};
const SUIT_BY_CODE = { S: "Spades", H: "Hearts", C: "Clubs", D: "Diamonds" };
const RANK_BY_CODE = {
    2: 2,
    3: 3,
    4: 4,
    5: 5,
    6: 6,
    7: 7,
    8: 8,
    9: 9,
    T: 10,
    10: 10,
    J: 11,
    Q: 12,
    K: 13,
    A: 14,
};
function makeStandardCustomDeck(mutator) {
    const cards = [];
    for (let s = 0; s < SUITS.length; s++) {
        const suit = SUITS[s];
        for (let r = 0; r < RANKS_INFO.length; r++) {
            const rank = RANKS_INFO[r].id;
            const opts = {};
            if (mutator) mutator(suit, rank, opts);
            cards.push({ suit, rank, opts });
        }
    }
    return cards;
}
function makeCityDeck() {
    const specs = [];
    const rankSeq = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 11, 12, 13];
    for (let s = 0; s < SUITS.length; s++) {
        for (let i = 0; i < rankSeq.length; i++) {
            specs.push({ suit: SUITS[s], rank: rankSeq[i], opts: {} });
        }
    }
    return specs;
}
function makeMadWorldDeck() {
    const specs = [];
    for (let s = 0; s < SUITS.length; s++) {
        for (let rank = 2; rank <= 9; rank++) {
            specs.push({ suit: SUITS[s], rank, opts: {} });
        }
    }
    return specs;
}
const CHALLENGE_DEFS = [
    {
        id: "c_omelette_1",
        order: 1,
        name: "The Omelette",
        rules: {
            custom: [{ id: "no_reward" }, { id: "no_extra_hand_money" }, { id: "no_interest" }],
            modifiers: [],
        },
        jokers: [{ id: "j_egg" }, { id: "j_egg" }, { id: "j_egg" }, { id: "j_egg" }, { id: "j_egg" }],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: {
            banned_cards: ["v_seed_money", "v_money_tree", "j_to_the_moon", "j_rocket", "j_golden", "j_satellite"],
            banned_tags: [],
            banned_other: [],
        },
    },
    {
        id: "c_city_1",
        order: 2,
        name: "15 Minute City",
        rules: { custom: [], modifiers: [] },
        jokers: [
            { id: "j_ride_the_bus", eternal: true },
            { id: "j_shortcut", eternal: true },
        ],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck", customCards: makeCityDeck() },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: [] },
    },
    {
        id: "c_rich_1",
        order: 3,
        name: "Rich get Richer",
        rules: {
            custom: [{ id: "chips_dollar_cap" }],
            modifiers: [{ id: "dollars", value: 100 }],
        },
        jokers: [],
        consumeables: [],
        vouchers: ["v_seed_money", "v_money_tree"],
        deck: { type: "Challenge Deck" },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: [] },
    },
    {
        id: "c_knife_1",
        order: 4,
        name: "On a Knife's Edge",
        rules: { custom: [], modifiers: [] },
        jokers: [{ id: "j_ceremonial", eternal: true, pinned: true }],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: [] },
    },
    {
        id: "c_xray_1",
        order: 5,
        name: "X-ray Vision",
        rules: {
            custom: [{ id: "flipped_cards", value: 4 }],
            modifiers: [],
        },
        jokers: [],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: [] },
    },
    {
        id: "c_mad_world_1",
        order: 6,
        name: "Mad World",
        rules: {
            custom: [{ id: "no_extra_hand_money" }, { id: "no_interest" }],
            modifiers: [],
        },
        jokers: [
            { id: "j_pareidolia", edition: "negative", eternal: true },
            { id: "j_business", eternal: true },
        ],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck", customCards: makeMadWorldDeck() },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: ["bl_plant"] },
    },
    {
        id: "c_luxury_1",
        order: 7,
        name: "Luxury Tax",
        rules: {
            custom: [{ id: "minus_hand_size_per_X_dollar", value: 5 }],
            modifiers: [{ id: "hand_size", value: 10 }],
        },
        jokers: [],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: [] },
    },
    {
        id: "c_non_perishable_1",
        order: 8,
        name: "Non-Perishable",
        rules: {
            custom: [{ id: "all_eternal" }],
            modifiers: [],
        },
        jokers: [],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: {
            banned_cards: [
                "j_gros_michel",
                "j_ice_cream",
                "j_cavendish",
                "j_turtle_bean",
                "j_ramen",
                "j_diet_cola",
                "j_selzer",
                "j_popcorn",
                "j_mr_bones",
                "j_invisible",
                "j_luchador",
            ],
            banned_tags: [],
            banned_other: ["bl_final_leaf"],
        },
    },
    {
        id: "c_medusa_1",
        order: 9,
        name: "Medusa",
        rules: { custom: [], modifiers: [] },
        jokers: [{ id: "j_marble", eternal: true }],
        consumeables: [],
        vouchers: [],
        deck: {
            type: "Challenge Deck",
            customCards: makeStandardCustomDeck((_suit, rank, opts) => {
                if (rank >= 11 && rank <= 13) opts.enhancement = "m_stone";
            }),
        },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: [] },
    },
    {
        id: "c_double_nothing_1",
        order: 10,
        name: "Double or Nothing",
        rules: {
            custom: [{ id: "debuff_played_cards" }],
            modifiers: [],
        },
        jokers: [],
        consumeables: [],
        vouchers: [],
        deck: {
            type: "Challenge Deck",
            customCards: makeStandardCustomDeck((_suit, _rank, opts) => {
                opts.seal = "Red";
            }),
        },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: [] },
    },
    {
        id: "c_typecast_1",
        order: 11,
        name: "Typecast",
        rules: {
            custom: [
                { id: "set_eternal_ante", value: 4 },
                { id: "set_joker_slots_ante", value: 4 },
            ],
            modifiers: [],
        },
        jokers: [],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: ["bl_final_leaf"] },
    },
    {
        id: "c_inflation_1",
        order: 12,
        name: "Inflation",
        rules: {
            custom: [{ id: "inflation" }],
            modifiers: [],
        },
        jokers: [{ id: "j_credit_card" }],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: {
            banned_cards: ["v_clearance_sale", "v_liquidation"],
            banned_tags: [],
            banned_other: [],
        },
    },
    {
        id: "c_bram_poker_1",
        order: 13,
        name: "Bram Poker",
        rules: {
            custom: [{ id: "no_shop_jokers" }],
            modifiers: [],
        },
        jokers: [{ id: "j_vampire", eternal: true }],
        consumeables: [{ id: "c_empress" }, { id: "c_emperor" }],
        vouchers: ["v_magic_trick", "v_illusion"],
        deck: { type: "Challenge Deck" },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: [] },
    },
    {
        id: "c_fragile_1",
        order: 14,
        name: "Fragile",
        rules: { custom: [], modifiers: [] },
        jokers: [
            { id: "j_oops", eternal: true, edition: "negative" },
            { id: "j_oops", eternal: true, edition: "negative" },
        ],
        consumeables: [],
        vouchers: [],
        deck: {
            type: "Challenge Deck",
            customCards: makeStandardCustomDeck((_suit, _rank, opts) => {
                opts.enhancement = "m_glass";
            }),
        },
        restrictions: {
            banned_cards: [
                "c_magician",
                "c_empress",
                "c_heirophant",
                "c_chariot",
                "c_devil",
                "c_tower",
                "c_lovers",
                "c_incantation",
                "c_grim",
                "c_familiar",
                "p_standard_normal_1",
                "p_standard_normal_2",
                "p_standard_normal_3",
                "p_standard_normal_4",
                "p_standard_jumbo_1",
                "p_standard_jumbo_2",
                "p_standard_mega_1",
                "p_standard_mega_2",
                "j_marble",
                "j_vampire",
                "j_midas_mask",
                "j_certificate",
                "v_magic_trick",
                "v_illusion",
            ],
            banned_tags: ["tag_standard"],
            banned_other: [],
        },
    },
    {
        id: "c_monolith_1",
        order: 15,
        name: "Monolith",
        rules: { custom: [], modifiers: [] },
        jokers: [
            { id: "j_obelisk", eternal: true },
            { id: "j_marble", eternal: true, edition: "negative" },
        ],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: [] },
    },
    {
        id: "c_blast_off_1",
        order: 16,
        name: "Blast Off",
        rules: {
            custom: [],
            modifiers: [
                { id: "hands", value: 2 },
                { id: "discards", value: 2 },
                { id: "joker_slots", value: 4 },
            ],
        },
        jokers: [
            { id: "j_constellation", eternal: true },
            { id: "j_rocket", eternal: true },
        ],
        consumeables: [],
        vouchers: ["v_planet_merchant", "v_planet_tycoon"],
        deck: { type: "Challenge Deck" },
        restrictions: {
            banned_cards: ["v_grabber", "v_nacho_tong", "j_burglar"],
            banned_tags: [],
            banned_other: [],
        },
    },
    {
        id: "c_five_card_1",
        order: 17,
        name: "Five-Card Draw",
        rules: {
            custom: [],
            modifiers: [
                { id: "hand_size", value: 5 },
                { id: "joker_slots", value: 7 },
                { id: "discards", value: 6 },
            ],
        },
        jokers: [{ id: "j_card_sharp" }, { id: "j_joker" }],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: {
            banned_cards: ["j_juggler", "j_troubadour", "j_turtle_bean"],
            banned_tags: [],
            banned_other: [],
        },
    },
    {
        id: "c_golden_needle_1",
        order: 18,
        name: "Golden Needle",
        rules: {
            custom: [{ id: "discard_cost", value: 1 }],
            modifiers: [
                { id: "hands", value: 1 },
                { id: "discards", value: 6 },
                { id: "dollars", value: 10 },
            ],
        },
        jokers: [{ id: "j_credit_card" }],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: {
            banned_cards: ["v_grabber", "v_nacho_tong", "j_burglar"],
            banned_tags: [],
            banned_other: [],
        },
    },
    {
        id: "c_cruelty_1",
        order: 19,
        name: "Cruelty",
        rules: {
            custom: [
                { id: "no_reward_specific", value: "Small" },
                { id: "no_reward_specific", value: "Big" },
            ],
            modifiers: [{ id: "joker_slots", value: 3 }],
        },
        jokers: [],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: [] },
    },
    {
        id: "c_jokerless_1",
        order: 20,
        name: "Jokerless",
        rules: {
            custom: [{ id: "no_shop_jokers" }],
            modifiers: [{ id: "joker_slots", value: 0 }],
        },
        jokers: [],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: {
            banned_cards: [
                "c_judgement",
                "c_wraith",
                "c_soul",
                "v_antimatter",
                "p_buffoon_normal_1",
                "p_buffoon_normal_2",
                "p_buffoon_jumbo_1",
                "p_buffoon_mega_1",
            ],
            banned_tags: [
                "tag_rare",
                "tag_uncommon",
                "tag_holo",
                "tag_polychrome",
                "tag_negative",
                "tag_foil",
                "tag_buffoon",
                "tag_top_up",
            ],
            banned_other: ["bl_final_acorn", "bl_final_heart", "bl_final_leaf"],
        },
    },
];
const CHALLENGE_BY_ID = Object.create(null);
for (let i = 0; i < CHALLENGE_DEFS.length; i++) {
    CHALLENGE_BY_ID[CHALLENGE_DEFS[i].id] = CHALLENGE_DEFS[i];
}
function buildChallengeDeck(challengeDef, nextSortId) {
    const specs =
        challengeDef && challengeDef.deck && challengeDef.deck.customCards
            ? challengeDef.deck.customCards
            : makeStandardCustomDeck(null);
    const out = [];
    for (let i = 0; i < specs.length; i++) {
        const sp = specs[i];
        const suit = (SUIT_BY_CODE[sp.suit] || sp.suit);
        const rank = Number(RANK_BY_CODE[String(sp.rank)] || sp.rank);
        out.push(makeCard(rank, suit, nextSortId(), sp.opts));
    }
    return out;
}
const FALLBACK_RULE_TEXT_EN = {
    ch_c_no_reward: "Blinds give no reward money",
    ch_c_no_reward_specific: "#1# Blinds give no reward money",
    ch_c_no_extra_hand_money: "Extra Hands no longer earn money",
    ch_c_no_interest: "Earn no Interest at end of round",
    ch_c_chips_dollar_cap: "Chips cannot exceed the current $",
    ch_c_flipped_cards: "1 in #1# cards are drawn face down",
    ch_c_minus_hand_size_per_X_dollar: "Hold -1 cards in hand for every $#1# you have",
    ch_c_all_eternal: "All Jokers become Eternal",
    ch_c_debuff_played_cards: "All Played cards become debuffed after scoring",
    ch_c_set_eternal_ante: "When ante #1# boss is defeated, all Jokers become eternal",
    ch_c_set_joker_slots_ante: "When ante #1# boss is defeated, set Joker slots to 0",
    ch_c_inflation: "Permanently raise all prices by $1 on every purchase",
    ch_c_no_shop_jokers: "Jokers no longer appear in the shop",
    ch_c_discard_cost: "Discards each cost $#1#",
    ch_m_dollars: "Start with $#1#",
    ch_m_discards: "#1# discards per round",
    ch_m_hands: "#1# hands per round",
    ch_m_reroll_cost: "$#1# base reroll cost",
    ch_m_joker_slots: "#1# Joker Slots",
    ch_m_consumable_slots: "#1# Consumable Slots",
    ch_m_hand_size: "#1# hand size",
};
function formatChallengeRuleText(rule, isCustom, locRuleMap) {
    const key = (isCustom ? "ch_c_" : "ch_m_") + rule.id;
    let raw = null;
    if (locRuleMap && locRuleMap[key]) {
        const entry = locRuleMap[key];
        let arr;
        if (Array.isArray(entry)) {
            arr = entry;
        } else {
            const obj = (entry);
            arr = obj.en || obj.text || obj.desc;
        }
        if (arr && arr.length > 0) raw = arr.join(" ");
    }
    if (!raw) raw = FALLBACK_RULE_TEXT_EN[key] || rule.id;
    if (rule.value !== undefined && rule.value !== null) {
        raw = raw.replace("#1#", String(rule.value));
    }
    return raw;
}

// ---- src/engine/profile.js ----
const SAVE_VERSION = 1;
const SAVE_PATHS = [
    "mc0:/BALATRO/save.json",
    "mc0:BALATRO/save.json",
    "mc1:/BALATRO/save.json",
    "mc1:BALATRO/save.json",
];
const LOCKED_DECK_KEYS = [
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
const LOCKED_VOUCHER_KEYS = [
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
const LEGENDARY_JOKER_KEYS = ["j_caino", "j_triboulet", "j_yorick", "j_chicot", "j_perkeo"];
const LOCKED_JOKER_KEYS = (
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
const LOCKED_DECK_SET = Object.create(null);
for (let i = 0; i < LOCKED_DECK_KEYS.length; i++) LOCKED_DECK_SET[LOCKED_DECK_KEYS[i]] = true;
const LOCKED_VOUCHER_SET = Object.create(null);
for (let i = 0; i < LOCKED_VOUCHER_KEYS.length; i++) LOCKED_VOUCHER_SET[LOCKED_VOUCHER_KEYS[i]] = true;
const LOCKED_JOKER_SET = Object.create(null);
for (let i = 0; i < LOCKED_JOKER_KEYS.length; i++) LOCKED_JOKER_SET[LOCKED_JOKER_KEYS[i]] = true;
const LEGENDARY_JOKER_SET = Object.create(null);
for (let i = 0; i < LEGENDARY_JOKER_KEYS.length; i++) LEGENDARY_JOKER_SET[LEGENDARY_JOKER_KEYS[i]] = true;
const DECK_UNLOCK_DESC_EN = {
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
function createEmptyProfile(name) {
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
function normalizeProfile(raw, fallbackName) {
    const rawObj = raw && typeof raw === "object" ? (raw) : null;
    const p = createEmptyProfile(rawObj && rawObj.name ? String(rawObj.name) : fallbackName);
    if (!rawObj) return p;
    p.allUnlocked = !!rawObj.allUnlocked;
    const copyNumMap = (src, dst) => {
        if (!src || typeof src !== "object") return;
        const srcObj = (src);
        const keys = Object.keys(srcObj);
        for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            const val = srcObj[k];
            if (typeof val === "number" && val > 0) dst[k] = Math.min(8, Math.floor(val));
        }
    };
    const copyBoolMap = (src, dst) => {
        if (!src || typeof src !== "object") return;
        const srcObj = (src);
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
        const rawStats = (rawObj.stats);
        const dstStats = ((p.stats));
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
function createDefaultSaveData() {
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
function normalizeSaveData(raw) {
    const d = createDefaultSaveData();
    if (!raw || typeof raw !== "object") return d;
    const rawObj = (raw);
    if (typeof rawObj.activeProfile === "number") {
        d.activeProfile = Math.max(0, Math.min(2, Math.floor(rawObj.activeProfile)));
    }
    if (rawObj.settings && typeof rawObj.settings === "object") {
        const rs = (rawObj.settings);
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
function isKeyInitiallyLocked(key) {
    return !!(LOCKED_DECK_SET[key] || LOCKED_JOKER_SET[key] || LOCKED_VOUCHER_SET[key]);
}
function isKeyUnlocked(profile, key) {
    if (!profile || profile.allUnlocked) return true;
    if (!isKeyInitiallyLocked(key)) return true;
    return !!(profile.unlocked && profile.unlocked[key]);
}
function isKeyDiscovered(profile, key) {
    if (!profile) return true;
    if (profile.allUnlocked) return true;
    return !!(profile.discovered && profile.discovered[key]);
}
function getUnlockedKeysMap(profile) {
    if (!profile || profile.allUnlocked) return null;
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
function getDeckMaxStake(profile, deckId) {
    if (!profile || !profile.deckWins) return 0;
    return Math.max(0, Math.min(8, profile.deckWins[deckId] || 0));
}
function getJokerMaxStake(profile, jokerId) {
    if (!profile || !profile.jokerWins) return 0;
    return Math.max(0, Math.min(8, profile.jokerWins[jokerId] || 0));
}
function isStakeUnlockedForDeck(profile, deckId, stakeLevel) {
    if (stakeLevel <= 1) return isKeyUnlocked(profile, deckId);
    if (!profile || profile.allUnlocked) return true;
    if (!isKeyUnlocked(profile, deckId)) return false;
    return getDeckMaxStake(profile, deckId) >= stakeLevel - 1;
}
function countDistinctDeckWins(profile) {
    if (!profile || !profile.deckWins) return 0;
    let c = 0;
    for (let i = 0; i < DECK_DEFS.length; i++) {
        if ((profile.deckWins[DECK_DEFS[i].id] || 0) >= 1) c++;
    }
    return c;
}
function areChallengesUnlocked(profile) {
    if (!profile) return false;
    return !!profile.allUnlocked || countDistinctDeckWins(profile) >= 5;
}
function isChallengeCompleted(profile, challengeId) {
    return !!(profile && profile.challengesCompleted && profile.challengesCompleted[challengeId]);
}
function computeProgressMetrics(profile) {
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
function toggleProfileUnlockAll(profile) {
    if (!profile) return false;
    profile.allUnlocked = !profile.allUnlocked;
    return profile.allUnlocked;
}
function resetProfile(saveData, idx) {
    if (!saveData || !Array.isArray(saveData.profiles)) return;
    const i = Math.max(0, Math.min(2, idx));
    saveData.profiles[i] = createEmptyProfile("P" + (i + 1));
}
function allRunPlayingCards(run) {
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
function tryUnlock(profile, key, kind, outList) {
    if (!profile || profile.unlocked[key]) return;
    profile.unlocked[key] = true;
    outList.push({ id: key, kind });
}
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
function recordRunEvent(profile, type, payload, run) {
    const unlockedNow = [];
    if (!profile) return unlockedNow;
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
let lastSaveStatus = "RAM";
function getLastSaveStatus() {
    return lastSaveStatus;
}
let mcDriversAttempted = false;
function ensureMemoryCardDrivers() {
    if (mcDriversAttempted) return;
    mcDriversAttempted = true;
    if (typeof IOP !== "undefined" && IOP) {
        const iopDyn = ((IOP));
        if (typeof iopDyn.loadModule === "function") {
            const mods = ["sio2man", "mcman", "mcserv"];
            for (let i = 0; i < mods.length; i++) {
                try {
                    iopDyn.loadModule(mods[i]);
                } catch (_e) {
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
function tryReadFileStd(path) {
    if (typeof std === "undefined" || !std) return null;
    const stdDyn = ((std));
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
function ensureDirForFile(path) {
    if (typeof os === "undefined" || !os || typeof os.mkdir !== "function") return null;
    const slash = path.lastIndexOf("/");
    let mkRes = null;
    if (slash > 0) {
        try {
            mkRes = os.mkdir(path.slice(0, slash));
        } catch (_e) {}
    }
    return mkRes;
}
function tryWriteFileStd(path, content, diagErrOut) {
    if (typeof std === "undefined" || !std) return false;
    const stdDyn = ((std));
    if (typeof stdDyn.open !== "function") return false;
    try {
        const mkRes = ensureDirForFile(path);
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
function loadSaveData() {
    ensureMemoryCardDrivers();
    for (let i = 0; i < SAVE_PATHS.length; i++) {
        const path = SAVE_PATHS[i];
        const raw = tryReadFileStd(path);
        if (raw) {
            try {
                const parsed = (JSON.parse(raw));
                lastSaveStatus = i < 2 ? "MC0" : "MC1";
                return normalizeSaveData(parsed);
            } catch (_e) {
            }
        }
    }
    const defSave = createDefaultSaveData();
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
function persistSaveData(saveData) {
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

// ---- src/engine/run.js ----
const WIN_ANTE = 8;
class BalatroRun {
    constructor(opts) {
        const o = opts || {};
        const seed = o.seed && String(o.seed).trim() ? String(o.seed).trim().toUpperCase() : generateRandomSeed();
        const challengeDef = o.challengeId ? CHALLENGE_BY_ID[o.challengeId] || null : null;
        const deckKey = challengeDef ? "b_challenge" : o.deckKey && DECK_BY_ID[o.deckKey] ? o.deckKey : "b_red";
        const stakeLevel = challengeDef ? 1 : Math.max(1, Math.min(8, o.stakeLevel || 1));
        this.seed = seed;
        this.rng = new RngState(seed, o.picks || null);
        this.deckKey = deckKey;
        this.deckDef = DECK_BY_ID[deckKey];
        this.stakeLevel = stakeLevel;
        this.stakeMods = getStakeModifiers(stakeLevel);
        this.challengeId = challengeDef ? challengeDef.id : null;
        this.challengeDef = challengeDef;
        this.seeded = !!o.seeded;
        this.unlockedKeys = o.unlockedKeys || null;
        this.onEvent = typeof o.onEvent === "function" ? o.onEvent : null;
        this.inflationCount = 0;
        this.everHadFiveOrMoreJokers = false;
        this.challengeRules = Object.create(null);
        this.bannedKeys = Object.create(null);
        const modOverrides = Object.create(null);
        if (challengeDef && challengeDef.rules) {
            const cust = challengeDef.rules.custom || [];
            for (let i = 0; i < cust.length; i++) {
                const r = cust[i];
                if (r.id === "no_reward_specific") {
                    if (!this.challengeRules.noRewardSpecific)
                        this.challengeRules.noRewardSpecific = Object.create(null);
                    if (typeof r.value === "string" && this.challengeRules.noRewardSpecific) {
                        this.challengeRules.noRewardSpecific[r.value] = true;
                    }
                } else if (r.id === "no_reward") this.challengeRules.noReward = true;
                else if (r.id === "no_extra_hand_money") this.challengeRules.noExtraHandMoney = true;
                else if (r.id === "no_interest") this.challengeRules.noInterest = true;
                else if (r.id === "chips_dollar_cap") this.challengeRules.chipsDollarCap = true;
                else if (r.id === "flipped_cards") this.challengeRules.flippedCards = Number(r.value) || 4;
                else if (r.id === "minus_hand_size_per_X_dollar")
                    this.challengeRules.minusHandSizePerXDollar = Number(r.value) || 5;
                else if (r.id === "all_eternal") this.challengeRules.allEternal = true;
                else if (r.id === "debuff_played_cards") this.challengeRules.debuffPlayedCards = true;
                else if (r.id === "set_eternal_ante") this.challengeRules.setEternalAnte = Number(r.value) || 4;
                else if (r.id === "set_joker_slots_ante") this.challengeRules.setJokerSlotsAnte = Number(r.value) || 4;
                else if (r.id === "inflation") this.challengeRules.inflation = true;
                else if (r.id === "no_shop_jokers") this.challengeRules.noShopJokers = true;
                else if (r.id === "discard_cost") this.challengeRules.discardCost = Number(r.value) || 1;
            }
            const mods = challengeDef.rules.modifiers || [];
            for (let i = 0; i < mods.length; i++) {
                modOverrides[mods[i].id] = Number(mods[i].value);
            }
        }
        if (challengeDef && challengeDef.restrictions) {
            const rs = challengeDef.restrictions;
            const lists = [rs.banned_cards || [], rs.banned_tags || [], rs.banned_other || []];
            for (let a = 0; a < lists.length; a++) {
                for (let i = 0; i < lists[a].length; i++) this.bannedKeys[lists[a][i]] = true;
            }
        }
        const params = startingParams(deckKey);
        params.discards -= this.stakeMods.discardsPenalty;
        if (modOverrides.dollars !== undefined) params.dollars = modOverrides.dollars;
        if (modOverrides.discards !== undefined) params.discards = modOverrides.discards;
        if (modOverrides.hands !== undefined) params.hands = modOverrides.hands;
        if (modOverrides.hand_size !== undefined) params.handSize = modOverrides.hand_size;
        if (modOverrides.joker_slots !== undefined) params.jokerSlots = modOverrides.joker_slots;
        if (modOverrides.consumable_slots !== undefined) params.consumableSlots = modOverrides.consumable_slots;
        if (modOverrides.reroll_cost !== undefined) params.rerollCost = modOverrides.reroll_cost;
        if (challengeDef && challengeDef.vouchers) {
            for (let i = 0; i < challengeDef.vouchers.length; i++) {
                params.vouchers.push(challengeDef.vouchers[i]);
            }
        }
        this.anteScaling = params.anteScaling;
        this.noInterest = params.noInterest || !!this.challengeRules.noInterest;
        this.moneyPerHand = params.moneyPerHand;
        this.moneyPerDiscard = params.moneyPerDiscard;
        this.startingDeckSize = 52;
        this.state = "BLIND_SELECT";
        this.deck = [];
        this.hand = [];
        this.handSort = "rank";
        this.discardPile = [];
        this.destroyedCards = [];
        this.hands = createHandsTable();
        this.ante = 1;
        this.blindAnte = 1;
        this.round = 0;
        this.dollars = params.dollars;
        this.bankruptAt = 0;
        this.chips = 0;
        this.roundResetsHands = params.hands;
        this.roundResetsDiscards = params.discards;
        this.handsLeft = params.hands;
        this.discardsLeft = params.discards;
        this.unusedDiscards = 0;
        this.handSize = params.handSize;
        this.tempHandsize = null;
        this.baseRerollCost = params.rerollCost;
        this.rerollCost = params.rerollCost;
        this.rerollCostIncrease = 0;
        this.tempRerollCost = null;
        this.freeRerolls = 0;
        this.interestCap = 25;
        this.interestAmount = 1;
        this.discountPercent = 0;
        this.editionRate = 1.0;
        this.jokerRate = 20.0;
        this.tarotRate = 4.0;
        this.planetRate = 4.0;
        this.playingCardRate = 0.0;
        this.spectralRate = params.spectralRate;
        this.jokerSlots = params.jokerSlots;
        this.consumableSlots = params.consumableSlots;
        this.shopJokerMax = 2;
        this.handsPlayedRound = 0;
        this.discardsUsedRound = 0;
        this.heartsPlayedThisRound = 0;
        this.handsPlayedTotal = 0;
        this.skips = 0;
        this.bossesUsed = Object.create(null);
        this.bossChoice = getNewBoss(this.rng, this.bossesUsed, 1, WIN_ANTE, this.bannedKeys);
        this.blindOnDeck = "Small"; // Small | Big | Boss
        this.activeBlind = null;
        this.smallDefeated = false;
        this.bigDefeated = false;
        this.smallSkipped = false;
        this.bigSkipped = false;
        this.bossRerolled = false;
        this.forcedTag = null;
        this.lastBlindBoss = false;
        this.mostPlayedHand = "High Card";
        this.lastHandPlayed = null;
        this.forcedCard = null;
        this.jokers = [];
        this.consumables = [];
        this.usedKeys = Object.create(null);
        this.usedVouchers = Object.create(null);
        this.poolFlags = Object.create(null);
        this.shop = null;
        this.pack = null;
        this.currentVoucher = null;
        this.blindTagSmall = "";
        this.blindTagBig = "";
        this.tags = [];
        this.orbitalChoices = Object.create(null);
        this.firstShopBuffoon = false;
        this.shopFree = false;
        this.shopD6ed = false;
        this.lastTarotPlanet = null;
        this.consumableUsage = Object.create(null);
        this.tarotsUsed = 0;
        this.ectoMinus = 1;
        this.probNormal = 1.0;
        this.mailCardId = 14;
        this.idolRank = 14;
        this.idolSuit = "Spades";
        this.ancientSuit = null;
        this.castleSuit = "Spades";
        this.sortIdCounter = 0;
        this.playingCardCounter = 0;
        this.pendingCashout = 0;
        this.evalBreakdown = null;
        this.lastPlay = null;
        this.won = false;
        this.endless = false;
        for (let i = 0; i < params.vouchers.length; i++) {
            const vk = params.vouchers[i];
            this.usedVouchers[vk] = true;
            this.applyVoucher(vk);
        }
        this.currentVoucher = nextVoucherKey(this, false);
        this.blindTagSmall = nextTagKey(this);
        this.blindTagBig = nextTagKey(this);
        let deck;
        if (this.challengeDef) {
            let sid = 0;
            deck = buildChallengeDeck(this.challengeDef, () => ++sid);
        } else {
            deck = buildDeck(params, this.rng);
        }
        this.sortIdCounter = deck.length;
        this.playingCardCounter = deck.length;
        this.startingDeckSize = deck.length;
        this.rng.pseudoshuffle(deck, "shuffle");
        this.deck = deck;
        if (this.challengeDef) {
            const cJokers = this.challengeDef.jokers || [];
            for (let i = 0; i < cJokers.length; i++) {
                const sj = cJokers[i];
                const sortId = this.nextSortId();
                this.addUsed(sj.id);
                const inst = createJokerInstance(sj.id, sortId, {
                    edition: sj.edition || null,
                    eternal: !!sj.eternal || !!this.challengeRules.allEternal,
                    pinned: !!sj.pinned,
                });
                inst.pinned = !!sj.pinned;
                this.addJoker(inst);
            }
            const cCons = this.challengeDef.consumeables || [];
            for (let i = 0; i < cCons.length; i++) {
                this.addConsumable(cCons[i].id);
            }
        }
        this.resetIdolCard();
        this.resetMailRank();
        this.ancientSuit = null;
        this.resetAncientCard();
        this.resetCastleCard();
        for (let i = 0; i < params.consumables.length; i++) {
            this.addConsumable(params.consumables[i]);
        }
        this.enterBlindSelect();
    }
    nextSortId() {
        this.sortIdCounter += 1;
        return this.sortIdCounter;
    }
    addUsed(key) {
        this.usedKeys[key] = (this.usedKeys[key] || 0) + 1;
    }
    removeUsed(key) {
        if (!this.usedKeys[key]) return;
        this.usedKeys[key] -= 1;
        if (this.usedKeys[key] <= 0) delete this.usedKeys[key];
    }
    showmanOwned() {
        return findJoker(this.jokers, "j_ring_master");
    }
    astronomerOwned() {
        return findJoker(this.jokers, "j_astronomer");
    }
    liveEvalMods() {
        return {
            fourFingers: findJoker(this.jokers, "j_four_fingers"),
            shortcut: findJoker(this.jokers, "j_shortcut"),
            smeared: findJoker(this.jokers, "j_smeared"),
        };
    }
    emitEvent(type, payload) {
        if (this.onEvent) this.onEvent(type, payload || {}, this);
    }
    effectiveHandSize() {
        let sz = this.handSize;
        if (this.challengeRules && this.challengeRules.minusHandSizePerXDollar) {
            sz -= Math.floor(Math.max(0, this.dollars) / this.challengeRules.minusHandSizePerXDollar);
        }
        return Math.max(1, sz);
    }
    affordable(cost) {
        return cost <= 0 || cost <= this.dollars - this.bankruptAt;
    }
    blindReward(proto) {
        if (this.challengeRules && this.challengeRules.noReward) return 0;
        if (this.challengeRules && this.challengeRules.noRewardSpecific) {
            const stage = proto.id === "bl_small" ? "Small" : proto.id === "bl_big" ? "Big" : "Boss";
            if (this.challengeRules.noRewardSpecific[stage]) return 0;
        }
        if (proto.id === "bl_small" && this.stakeMods.noSmallBlindReward) return 0;
        return proto.dollars;
    }
    blindRequirement(proto, ante) {
        return getBlindChipsRequirement(proto, ante, this.stakeMods.scaling, this.anteScaling);
    }
    levelUpHand(ht, amount) {
        levelUpHand(this.hands, ht, amount);
    }
    enterBlindSelect() {
        this.state = "BLIND_SELECT";
        this.rollOrbitalChoices();
        applyTags(this, "Immediate");
        applyNewBlindChoiceTags(this);
    }
    rollOrbitalChoices() {
        if (!this.orbitalChoices[this.ante]) this.orbitalChoices[this.ante] = [null, null, null];
        const entry = this.orbitalChoices[this.ante];
        const pool = visibleHandsInPairsOrder(this.hands);
        const blindNames = ["small", "big", "boss"];
        for (let slot = 0; slot < 3; slot++) {
            if (entry[slot]) continue;
            const drawn = pool[elementIndex(this.rng, "orbital", pool.length)];
            entry[slot] = this.rng.picks
                ? this.rng.picks.decide({ kind: "orbital", ante: this.ante, blind: blindNames[slot] }, drawn, pool)
                : drawn;
        }
    }
    orbitalChoice(stage) {
        const slot = stage === "Small" ? 0 : stage === "Big" ? 1 : 2;
        return this.orbitalChoices[this.ante] ? this.orbitalChoices[this.ante][slot] : null;
    }
    addJoker(j) {
        if (j.edition === "negative") this.jokerSlots += 1;
        this.jokerPassivesOn(j);
        if (j.pinned) {
            let pIdx = 0;
            while (pIdx < this.jokers.length && this.jokers[pIdx].pinned) pIdx++;
            this.jokers.splice(pIdx, 0, j);
        } else {
            this.jokers.push(j);
        }
        if (this.jokers.length > 4) this.everHadFiveOrMoreJokers = true;
    }
    addCopiedJoker(copy) {
        this.addJoker(copy);
        if (copy.perishTally === 0) this.jokerPassivesOff(copy);
    }
    removeJokerAt(idx) {
        const j = this.jokers.splice(idx, 1)[0];
        if (!j) return;
        if (j.edition === "negative") this.jokerSlots -= 1;
        if (!j.debuffed) this.jokerPassivesOff(j);
        this.removeUsed(j.id);
    }
    addConsumable(key) {
        const c = createConsumableInstance(this, key);
        this.consumables.push(c);
        return c;
    }
    jokerPassivesOn(j) {
        if (j.id === "j_juggler") this.handSize += 1;
        else if (j.id === "j_drunkard") {
            this.roundResetsDiscards += 1;
            this.discardsLeft += 1;
        } else if (j.id === "j_merry_andy") {
            this.handSize -= 1;
            this.roundResetsDiscards += 3;
            this.discardsLeft += 3;
        } else if (j.id === "j_credit_card") this.bankruptAt -= 20;
        else if (j.id === "j_chicot") {
            if (this.activeBlind && this.activeBlind.proto.isBoss && !this.activeBlind.disabled) {
                this.disableBoss();
            }
        } else if (j.id === "j_chaos") {
            this.freeRerolls += 1;
            calculateRerollCost(this, true);
        } else if (j.id === "j_turtle_bean") {
            this.handSize += Math.floor(j.state.extra);
        } else if (j.id === "j_oops") {
            this.probNormal *= 2.0;
        } else if (j.id === "j_to_the_moon") {
            this.interestAmount += 1;
        } else if (j.id === "j_troubadour") {
            this.handSize += 2;
            this.roundResetsHands -= 1;
        } else if (j.id === "j_stuntman") {
            this.handSize -= 2;
        }
    }
    jokerPassivesOff(j) {
        if (j.id === "j_juggler") this.handSize -= 1;
        else if (j.id === "j_drunkard") {
            this.roundResetsDiscards -= 1;
            this.discardsLeft -= 1;
        } else if (j.id === "j_merry_andy") {
            this.handSize += 1;
            this.roundResetsDiscards -= 3;
            this.discardsLeft -= 3;
        } else if (j.id === "j_credit_card") this.bankruptAt += 20;
        else if (j.id === "j_chaos") {
            this.freeRerolls -= 1;
            calculateRerollCost(this, true);
        } else if (j.id === "j_turtle_bean") {
            this.handSize -= Math.floor(j.state.extra);
        } else if (j.id === "j_oops") {
            this.probNormal /= 2.0;
        } else if (j.id === "j_to_the_moon") {
            this.interestAmount -= 1;
        } else if (j.id === "j_troubadour") {
            this.handSize -= 2;
            this.roundResetsHands += 1;
        } else if (j.id === "j_stuntman") {
            this.handSize += 2;
        }
    }
    setJokerDebuffed(idx, debuff) {
        const j = this.jokers[idx];
        if (!j) return;
        if (j.perishTally === 0 && !debuff) return;
        if (j.debuffed === debuff) return;
        j.debuffed = debuff;
        if (debuff) this.jokerPassivesOff(j);
        else this.jokerPassivesOn(j);
    }
    jokerSellingCardPass() {
        for (let i = 0; i < this.jokers.length; i++) {
            const res = resolveEffectiveJoker(this.jokers, i);
            if (!res || res.blueprint) continue;
            if (this.jokers[res.idx].id === "j_campfire") this.jokers[res.idx].state.xMult += 0.25;
        }
    }
    applyVoucher(key) {
        applyVoucherEffect(this, key);
    }
    validResetCards() {
        const all = [];
        const lists = [this.deck, this.hand, this.discardPile];
        for (let a = 0; a < lists.length; a++) {
            for (let i = 0; i < lists[a].length; i++) {
                const c = lists[a][i];
                if (c.enhancement !== "m_stone") all.push({ sortId: c.sortId, rank: c.rank, suit: c.suit });
            }
        }
        all.sort((a, b) => a.sortId - b.sortId);
        return all;
    }
    resetIdolCard() {
        this.idolRank = 14;
        this.idolSuit = "Spades";
        const cards = this.validResetCards();
        if (cards.length > 0) {
            const pick = cards[elementIndex(this.rng, "idol" + this.ante, cards.length)];
            this.idolRank = pick.rank;
            this.idolSuit = pick.suit;
        }
    }
    resetMailRank() {
        this.mailCardId = 14;
        const cards = this.validResetCards();
        if (cards.length > 0) {
            const pick = cards[elementIndex(this.rng, "mail" + this.ante, cards.length)];
            this.mailCardId = pick.rank;
        }
    }
    resetAncientCard() {
        const order = ["Spades", "Hearts", "Clubs", "Diamonds"];
        const pool = order.filter((s) => s !== this.ancientSuit);
        this.ancientSuit = pool[elementIndex(this.rng, "anc" + this.ante, pool.length)];
    }
    resetCastleCard() {
        this.castleSuit = "Spades";
        const cards = this.validResetCards();
        if (cards.length > 0) {
            const pick = cards[elementIndex(this.rng, "cas" + this.ante, cards.length)];
            this.castleSuit = pick.suit;
        }
    }
    jokerEnv(inPlay) {
        const extraPlay = inPlay || [];
        let steel = 0,
            stone = 0,
            driver = 0,
            nine = 0,
            len = 0;
        const lists = [this.deck, this.hand, this.discardPile, extraPlay];
        for (let a = 0; a < lists.length; a++) {
            for (let i = 0; i < lists[a].length; i++) {
                const c = lists[a][i];
                len++;
                if (c.enhancement === "m_steel") steel++;
                else if (c.enhancement === "m_stone") stone++;
                if (c.enhancement) driver++;
                if (c.enhancement !== "m_stone" && c.rank === 9) nine++;
            }
        }
        let planetsUsed = 0;
        const uKeys = Object.keys(this.consumableUsage);
        for (let i = 0; i < uKeys.length; i++) {
            const m = CONSUMABLE_BY_ID[uKeys[i]];
            if (m && m.set === "Planet") planetsUsed++;
        }
        return {
            ante: this.ante,
            probNormal: this.probNormal,
            deckLen: this.deck.length,
            discardsLeft: this.discardsLeft,
            discardsUsedRound: this.discardsUsedRound,
            handsLeft: this.handsLeft,
            handsPlayedRound: this.handsPlayedRound,
            handsPlayedTotal: this.handsPlayedTotal,
            dollars: this.dollars,
            skips: this.skips,
            consumablesLen: this.consumables.length,
            consumableSlots: this.consumableSlots,
            jokerSlots: this.jokerSlots,
            tarotsUsed: this.tarotsUsed,
            planetsUsed: planetsUsed,
            mailCardId: this.mailCardId,
            idolRank: this.idolRank,
            idolSuit: this.idolSuit,
            ancientSuit: this.ancientSuit,
            castleSuit: this.castleSuit,
            discountPercent: this.discountPercent,
            observatory: !!this.usedVouchers["v_observatory"],
            consumableKeys: this.consumables.map((c) => c.id),
            playingCardsLen: len,
            startingDeckSize: this.startingDeckSize,
            steelTally: steel,
            stoneTally: stone,
            driverTally: driver,
            nineTally: nine,
            blindIsBoss: !!(this.activeBlind && this.activeBlind.proto.isBoss),
            blindChips: this.activeBlind ? this.activeBlind.chips : 0,
            gameChips: this.chips,
            sortIdBase: this.sortIdCounter,
        };
    }
    applyJokerOutbox(out) {
        this.sortIdCounter += out.sortIdsUsed || 0;
        this.playingCardCounter += out.playingCardsDelta || 0;
        for (let i = 0; i < out.events.length; i++) {
            const ev = out.events[i];
            if (ev.type === "create_consumable") {
                const k = createConsumableKey(this, ev.set, ev.append, false);
                this.addConsumable(k);
            } else if (ev.type === "destroy_joker") {
                const pos = this.jokers.findIndex((j) => j.sortId === ev.sortId);
                if (pos !== -1) this.removeJokerAt(pos);
            } else if (ev.type === "set_gros_michel_extinct") {
                this.poolFlags["gros_michel_extinct"] = true;
            } else if (ev.type === "create_jokers") {
                for (let k = 0; k < ev.count; k++) {
                    const j = createJokerForRun(this, 0.0, false, "rif", "Direct");
                    this.addJoker(j);
                }
            } else if (ev.type === "disable_boss") {
                this.disableBoss();
            } else if (ev.type === "burglar") {
                this.handsLeft += 3;
                this.discardsLeft = 0;
            } else if (ev.type === "create_marble_stone") {
                const fIdx = elementIndex(this.rng, "marb_fr" + this.ante, 52);
                const front = cardFrontFromIndex(fIdx);
                this.playingCardCounter += 1;
                const card = makeCard(front.rank, front.suit, this.nextSortId(), { enhancement: "m_stone" });
                this.deck.unshift(card);
            } else if (ev.type === "create_certificate") {
                const fIdx = elementIndex(this.rng, "cert_fr" + this.ante, 52);
                const front = cardFrontFromIndex(fIdx);
                const sPoll = this.rng.random("certsl" + this.ante);
                let seal = "Purple";
                if (sPoll > 0.75) seal = "Red";
                else if (sPoll > 0.5) seal = "Blue";
                else if (sPoll > 0.25) seal = "Gold";
                this.playingCardCounter += 1;
                const card = makeCard(front.rank, front.suit, this.nextSortId(), { seal });
                this.hand.push(card);
                sortCards(this.hand, this.handSort);
            } else if (ev.type === "gift_card") {
                for (let k = 0; k < this.jokers.length; k++) this.jokers[k].extraValue += 1;
                for (let k = 0; k < this.consumables.length; k++) this.consumables[k].extraValue += 1;
            } else if (ev.type === "turtle_bean_shrink") {
                this.handSize -= 1;
            }
        }
    }
    selectBlind() {
        if (this.state !== "BLIND_SELECT") return { ok: false, error: "Wrong state" };
        this.round += 1;
        const blindId =
            this.blindOnDeck === "Small" ? "bl_small" : this.blindOnDeck === "Big" ? "bl_big" : this.bossChoice;
        this.handsLeft = Math.max(1, this.roundResetsHands);
        this.discardsLeft = Math.max(0, this.roundResetsDiscards);
        this.handsPlayedRound = 0;
        this.discardsUsedRound = 0;
        this.heartsPlayedThisRound = 0;
        this.rerollCostIncrease = 0;
        this.freeRerolls = this.jokers.filter((j) => j.id === "j_chaos" && !j.debuffed).length;
        calculateRerollCost(this, true);
        const hKeys = Object.keys(this.hands);
        for (let i = 0; i < hKeys.length; i++) this.hands[hKeys[i]].playedThisRound = 0;
        const blind = createActiveBlind(blindId, this.ante, this.stakeMods.scaling, this.anteScaling);
        this.lastBlindBoss = blind.proto.isBoss;
        [this.deck, this.hand, this.discardPile].forEach((arr) => {
            for (let i = 0; i < arr.length; i++) arr[i].faceDown = false;
        });
        if (!blind.disabled) {
            if (blind.id === "bl_water") {
                blind.discardsSub = this.discardsLeft;
                this.discardsLeft -= blind.discardsSub;
            } else if (blind.id === "bl_needle") {
                blind.handsSub = this.roundResetsHands - 1;
                this.handsLeft -= blind.handsSub;
            } else if (blind.id === "bl_manacle") {
                this.handSize -= 1;
            } else if (blind.id === "bl_final_acorn") {
                for (let i = 0; i < this.jokers.length; i++) this.jokers[i].flipped = true;
                if (this.jokers.length > 1) {
                    let seedVal = 0;
                    for (let k = 0; k < 3; k++) seedVal = this.rng.pseudoseed("aajk");
                    this.jokers.sort((a, b) => a.sortId - b.sortId);
                    const lr = LuaRandom.seeded(seedVal);
                    for (let i = this.jokers.length - 1; i >= 1; i--) {
                        const j = lr.randomRange(1, i + 1) - 1;
                        const tmp = this.jokers[i];
                        this.jokers[i] = this.jokers[j];
                        this.jokers[j] = tmp;
                    }
                }
            }
        }
        const pareidolia = findJoker(this.jokers, "j_pareidolia");
        const smeared = findJoker(this.jokers, "j_smeared");
        [this.deck, this.hand, this.discardPile].forEach((arr) => {
            for (let i = 0; i < arr.length; i++) {
                arr[i].debuff = !!arr[i].permaDebuff || isCardDebuffedByBlind(blind, arr[i], pareidolia, smeared);
            }
        });
        this.activeBlind = blind;
        const env = this.jokerEnv();
        const out = {
            events: [],
            dollarBuffer: 0,
            jokerBuffer: 0,
            consumableBuffer: 0,
            sortIdsUsed: 0,
            playingCardsDelta: 0,
        };
        runSettingBlindHooks(this.jokers, env, out, this.rng);
        this.applyJokerOutbox(out);
        this.rng.pseudoshuffle(this.deck, "nr" + this.ante);
        applyTags(this, "RoundStartBonus");
        this.drawToHand();
        this.state = "PLAYING";
        this.emitEvent("discover", { key: blind.id, kind: "Blind" });
        return { ok: true };
    }
    drawToHand() {
        const blind = this.activeBlind;
        const serpent =
            blind &&
            !blind.disabled &&
            blind.id === "bl_serpent" &&
            (this.handsPlayedRound > 0 || this.discardsUsedRound > 0);
        const effHandSize = this.effectiveHandSize();
        const space = serpent
            ? Math.min(this.deck.length, 3)
            : Math.min(this.deck.length, Math.max(0, effHandSize - this.hand.length));
        const pareidolia = findJoker(this.jokers, "j_pareidolia");
        for (let i = 0; i < space; i++) {
            const card = this.deck.pop();
            if (!card) break;
            card.selected = false;
            card.faceDown = stayFlippedByBlind(
                blind,
                this.rng,
                card,
                this.handsPlayedRound,
                this.discardsUsedRound,
                this.probNormal,
                pareidolia
            );
            if (this.challengeRules && this.challengeRules.flippedCards && !card.faceDown) {
                if (this.rng.random("flipped_cards" + this.ante) < 1.0 / this.challengeRules.flippedCards) {
                    card.faceDown = true;
                }
            }
            this.hand.push(card);
        }
        sortCards(this.hand, this.handSort);
        if (this.handsPlayedRound === 0 && this.discardsUsedRound === 0) {
            const out = {
                events: [],
                dollarBuffer: 0,
                jokerBuffer: 0,
                consumableBuffer: 0,
                sortIdsUsed: 0,
                playingCardsDelta: 0,
            };
            runFirstHandDrawnHooks(this.jokers, out);
            this.applyJokerOutbox(out);
        }
        let crimson = false;
        if (blind && !blind.disabled) {
            if (blind.id === "bl_final_bell") {
                const hasForced = this.forcedCard && this.hand.some((c) => c.sortId === this.forcedCard);
                if (!hasForced && this.hand.length > 0) {
                    const ids = this.hand.map((c) => c.sortId).sort((a, b) => a - b);
                    this.forcedCard = ids[elementIndex(this.rng, "cerulean_bell", ids.length)];
                    for (let i = 0; i < this.hand.length; i++) {
                        this.hand[i].forcedSelection = this.hand[i].sortId === this.forcedCard;
                        if (this.hand[i].forcedSelection) this.hand[i].selected = true;
                    }
                }
            }
            crimson = blind.id === "bl_final_heart" && blind.prepped;
            blind.prepped = false;
        }
        if (crimson) {
            const cand = this.jokers
                .filter((j) => !j.debuffed || this.jokers.length < 2)
                .map((j) => j.sortId)
                .sort((a, b) => a - b);
            for (let i = 0; i < this.jokers.length; i++) this.setJokerDebuffed(i, false);
            if (cand.length > 0) {
                const sid = cand[elementIndex(this.rng, "crimson_heart", cand.length)];
                const idx = this.jokers.findIndex((j) => j.sortId === sid);
                if (idx !== -1) this.setJokerDebuffed(idx, true);
            }
        }
    }
    disableBoss() {
        const blind = this.activeBlind;
        if (!blind || blind.disabled) return;
        disableActiveBlind(blind);
        if (blind.id === "bl_water") this.discardsLeft += blind.discardsSub;
        for (let i = 0; i < this.hand.length; i++) this.hand[i].faceDown = false;
        if (blind.id === "bl_needle") this.handsLeft += blind.handsSub;
        if (blind.id === "bl_final_bell") {
            this.forcedCard = null;
            for (let i = 0; i < this.hand.length; i++) this.hand[i].forcedSelection = false;
        }
        if (blind.id === "bl_manacle") {
            this.handSize += 1;
            if (this.deck.length > 0) {
                const card = this.deck.pop();
                if (card) {
                    card.selected = false;
                    this.hand.push(card);
                    sortCards(this.hand, this.handSort);
                }
            }
        }
        [this.deck, this.hand, this.discardPile].forEach((arr) => {
            for (let i = 0; i < arr.length; i++) arr[i].debuff = !!arr[i].permaDebuff;
        });
        if (blind.proto.isBoss && this.chips >= blind.chips && this.state === "PLAYING") {
            this.endRound();
        }
    }
    skipBlind() {
        if (this.state !== "BLIND_SELECT") return { ok: false, error: "Wrong state" };
        if (this.blindOnDeck === "Boss") return { ok: false, error: "Cannot skip Boss" };
        this.skips += 1;
        const stage = this.blindOnDeck;
        const key = stage === "Small" ? this.blindTagSmall : this.blindTagBig;
        const orbital = key === "tag_orbital" ? this.orbitalChoice(stage) : null;
        addTag(this, key, orbital);
        if (stage === "Small") {
            this.smallSkipped = true;
            this.blindOnDeck = "Big";
        } else {
            this.bigSkipped = true;
            this.blindOnDeck = "Boss";
        }
        applyTags(this, "Immediate");
        applyNewBlindChoiceTags(this);
        return { ok: true };
    }
    canRerollBoss() {
        return (
            this.state === "BLIND_SELECT" &&
            this.dollars - this.bankruptAt - 10 >= 0 &&
            (!!this.usedVouchers["v_retcon"] || (!!this.usedVouchers["v_directors_cut"] && !this.bossRerolled))
        );
    }
    rerollBoss() {
        if (!this.canRerollBoss()) return { ok: false, error: "Cannot reroll boss" };
        this.bossRerolled = true;
        this.dollars -= 10;
        this.bossChoice = getNewBoss(this.rng, this.bossesUsed, this.ante, WIN_ANTE, this.bannedKeys);
        applyNewBlindChoiceTags(this);
        return { ok: true };
    }
    sortHand(mode) {
        this.handSort = mode;
        sortCards(this.hand, this.handSort);
    }
    moveHandCard(from, to) {
        if (from < 0 || from >= this.hand.length || to < 0 || to >= this.hand.length || from === to) return false;
        const c = this.hand.splice(from, 1)[0];
        this.hand.splice(to, 0, c);
        return true;
    }
    moveJoker(from, to) {
        if (from < 0 || from >= this.jokers.length || to < 0 || to >= this.jokers.length || from === to) return false;
        if (this.jokers[from].pinned || this.jokers[to].pinned) return false;
        const j = this.jokers.splice(from, 1)[0];
        this.jokers.splice(to, 0, j);
        return true;
    }
    previewSelectedHand() {
        const sel = this.hand.filter((c) => c.selected);
        if (sel.length === 0) return null;
        const info = getPokerHandInfo(sel, this.liveEvalMods());
        const row = this.hands[info.handType];
        return {
            handType: info.handType,
            level: row.level,
            chips: row.chips,
            mult: row.mult,
            scoring: info.scoring,
        };
    }
    playSelectedHand() {
        if (this.state !== "PLAYING") return { ok: false, error: "Wrong state" };
        const indices = [];
        for (let i = 0; i < this.hand.length; i++) {
            if (this.hand[i].selected) indices.push(i);
        }
        if (indices.length === 0 || indices.length > 5) return { ok: false, error: "Select 1-5 cards" };
        if (this.forcedCard) {
            const fi = this.hand.findIndex((c) => c.sortId === this.forcedCard);
            if (fi !== -1 && indices.indexOf(fi) === -1) return { ok: false, error: "Forced card must be played" };
        }
        const play = [];
        for (let i = indices.length - 1; i >= 0; i--) {
            const c = this.hand.splice(indices[i], 1)[0];
            c.faceDown = false;
            c.selected = false;
            c.forcedSelection = false;
            play.unshift(c);
        }
        const blind = this.activeBlind;
        if (blind && !blind.disabled) {
            if (blind.id === "bl_hook") {
                blind.triggered = true;
                let candidates = this.hand.map((c) => c.sortId);
                const picked = [];
                for (let k = 0; k < 2; k++) {
                    if (this.hand.length > k && candidates.length > 0) {
                        const sorted = candidates.slice().sort((a, b) => a - b);
                        const sid = sorted[elementIndex(this.rng, "hook", sorted.length)];
                        candidates = candidates.filter((s) => s !== sid);
                        picked.push(sid);
                    }
                }
                if (picked.length > 0) {
                    const hooked = [];
                    for (let i = this.hand.length - 1; i >= 0; i--) {
                        if (picked.indexOf(this.hand[i].sortId) !== -1) {
                            hooked.unshift(this.hand.splice(i, 1)[0]);
                        }
                    }
                    this.discardCardsInternal(hooked, true);
                }
            } else if (blind.id === "bl_tooth") {
                blind.triggered = true;
                this.dollars -= play.length;
            } else if (blind.id === "bl_fish") {
                blind.prepped = true;
            } else if (blind.id === "bl_final_heart" && this.jokers.length > 0) {
                blind.prepped = true;
            }
        }
        this.handsLeft -= 1;
        const env = this.jokerEnv(play);
        const out = {
            events: [],
            dollarBuffer: 0,
            jokerBuffer: 0,
            consumableBuffer: 0,
            sortIdsUsed: 0,
            playingCardsDelta: 0,
        };
        const dollarsRef = { value: this.dollars };
        const result = evaluatePlay({
            play,
            held: this.hand,
            jokers: this.jokers,
            handsTable: this.hands,
            rng: this.rng,
            blind: this.activeBlind,
            mostPlayed: this.mostPlayedHand,
            dollarsRef,
            mods: this.liveEvalMods(),
            probNormal: this.probNormal,
            balance: !!this.deckDef.config.plasma,
            chipsDollarCap: !!(this.challengeRules && this.challengeRules.chipsDollarCap),
            env,
            out,
        });
        this.dollars = dollarsRef.value;
        this.applyJokerOutbox(out);
        this.chips += result.score;
        this.lastHandPlayed = result.handType;
        this.handsPlayedRound += 1;
        this.handsPlayedTotal += 1;
        for (let i = 0; i < play.length; i++) {
            if (play[i].suit === "Hearts" && play[i].enhancement !== "m_stone") {
                this.heartsPlayedThisRound += 1;
            }
            if (this.challengeRules && this.challengeRules.debuffPlayedCards) {
                play[i].permaDebuff = true;
                play[i].debuff = true;
            }
        }
        for (let i = play.length - 1; i >= 0; i--) {
            if (result.destroyed.indexOf(i) !== -1) {
                this.destroyedCards.push(play[i]);
            } else {
                play[i].playedThisAnte = true;
                this.discardPile.push(play[i]);
            }
        }
        this.lastPlay = Object.assign({}, result, { playedCards: play });
        this.emitEvent("play_hand", {
            result: this.lastPlay,
            playedCards: play,
            handsLeft: this.handsLeft,
            discardsUsed: this.discardsUsedRound,
        });
        const wonBlind = this.activeBlind && this.chips >= this.activeBlind.chips;
        if (wonBlind || this.handsLeft <= 0) {
            this.endRound();
        } else {
            this.drawToHand();
        }
        return { ok: true, result: this.lastPlay };
    }
    discardSelectedCards() {
        if (this.state !== "PLAYING") return { ok: false, error: "Wrong state" };
        if (this.discardsLeft <= 0) return { ok: false, error: "No discards left" };
        const indices = [];
        for (let i = 0; i < this.hand.length; i++) {
            if (this.hand[i].selected) indices.push(i);
        }
        if (indices.length === 0 || indices.length > 5) return { ok: false, error: "Select 1-5 cards" };
        if (this.forcedCard) {
            const fi = this.hand.findIndex((c) => c.sortId === this.forcedCard);
            if (fi !== -1 && indices.indexOf(fi) === -1) return { ok: false, error: "Forced card must be included" };
        }
        const dCost = (this.challengeRules && this.challengeRules.discardCost) || 0;
        if (dCost > 0 && !this.affordable(dCost)) {
            return { ok: false, error: "Not enough money" };
        }
        if (dCost > 0) {
            this.dollars -= dCost;
        }
        const cards = [];
        for (let i = indices.length - 1; i >= 0; i--) {
            const c = this.hand.splice(indices[i], 1)[0];
            c.selected = false;
            c.forcedSelection = false;
            cards.unshift(c);
        }
        this.discardsLeft -= 1;
        const prevDollars = this.dollars;
        this.discardCardsInternal(cards, false);
        const earnedDollars = this.dollars - prevDollars;
        this.discardsUsedRound += 1;
        this.emitEvent("discard", { discardedCards: cards, earnedDollars });
        this.drawToHand();
        return { ok: true, discardedCards: cards, earnedDollars };
    }
    discardCardsInternal(cards, hook) {
        const env = this.jokerEnv();
        const mods = this.liveEvalMods();
        const out = {
            events: [],
            dollarBuffer: 0,
            jokerBuffer: 0,
            consumableBuffer: 0,
            sortIdsUsed: 0,
            playingCardsDelta: 0,
        };
        const dollarsRef = { value: this.dollars };
        runPreDiscardHooks(this.jokers, cards, hook, this.hands, mods, env, (sel, m) => {
            const info = getPokerHandInfo(sel, m);
            levelUpHand(this.hands, info.handType, 1);
        });
        let purpleTriggers = 0;
        const destroyedNow = [];
        for (let i = 0; i < cards.length; i++) {
            const card = cards[i];
            if (
                card.seal === "Purple" &&
                !card.debuff &&
                this.consumables.length + purpleTriggers < this.consumableSlots
            ) {
                purpleTriggers++;
            }
            const removed = runOnDiscardCardHooks(this.jokers, card, cards, env, out, dollarsRef);
            if (removed) {
                destroyedNow.push(card);
                this.destroyedCards.push(card);
            } else {
                card.faceDown = false;
                this.discardPile.push(card);
            }
        }
        if (destroyedNow.length > 0) runOnCardsDestroyedHooks(this.jokers, destroyedNow);
        this.dollars = dollarsRef.value;
        this.applyJokerOutbox(out);
        for (let i = 0; i < purpleTriggers; i++) {
            const key = createConsumableKey(this, "Tarot", "8ba", false);
            this.addConsumable(key);
        }
    }
    endRound() {
        let gameOver = !!(this.activeBlind && this.chips - this.activeBlind.chips < 0);
        const env = this.jokerEnv();
        const out = {
            events: [],
            dollarBuffer: 0,
            jokerBuffer: 0,
            consumableBuffer: 0,
            sortIdsUsed: 0,
            playingCardsDelta: 0,
        };
        const saved = runEndOfRoundJokerHooks(this.jokers, this.hands, gameOver, env, out, this.rng);
        for (let i = 0; i < this.jokers.length; i++) {
            if (this.jokers[i].rental) this.dollars -= RENTAL_RATE;
            const pt = this.jokers[i].perishTally;
            if (pt === 1) {
                this.jokers[i].perishTally = 0;
                this.setJokerDebuffed(i, true);
            } else if (pt !== null && pt > 1) {
                this.jokers[i].perishTally = pt - 1;
            }
        }
        this.applyJokerOutbox(out);
        if (saved) gameOver = false;
        if (gameOver) {
            this.state = "GAME_OVER";
            this.emitEvent("game_over", {});
            return;
        }
        this.unusedDiscards += this.discardsLeft;
        const blind = this.activeBlind;
        if (!blind) return;
        const blindProto = blind.proto;
        const blindDisabled = blind.disabled;
        const defeatedAnte = this.ante;
        if (this.ante === WIN_ANTE && blindProto.isBoss && !this.endless) {
            this.won = true;
        }
        if (blindProto.isBoss) {
            const drawnMost = mostPlayedPokerHand(this.hands);
            this.mostPlayedHand = this.rng.picks
                ? this.rng.picks.decide({ kind: "ox_most_played", ante: this.ante }, drawnMost, null)
                : drawnMost;
        }
        if (blindProto.isBoss && this.challengeRules) {
            if (this.challengeRules.setEternalAnte === defeatedAnte) {
                for (let i = 0; i < this.jokers.length; i++) {
                    this.jokers[i].eternal = true;
                    this.jokers[i].perishTally = null;
                }
            }
            if (this.challengeRules.setJokerSlotsAnte === defeatedAnte) {
                let negCount = 0;
                for (let i = 0; i < this.jokers.length; i++) {
                    if (this.jokers[i].edition === "negative") negCount++;
                }
                this.jokerSlots = negCount;
            }
        }
        let planetTriggers = 0;
        for (let i = 0; i < this.hand.length; i++) {
            const card = this.hand[i];
            let total = 1;
            let rep = 0;
            while (rep < total) {
                let hDollars = 0;
                let blueFired = false;
                if (!card.debuff) {
                    if (card.enhancement === "m_gold") hDollars = 3;
                    if (card.seal === "Blue" && this.consumables.length + planetTriggers < this.consumableSlots) {
                        planetTriggers++;
                        blueFired = true;
                    }
                }
                if (rep === 0) {
                    const has = hDollars > 0 || blueFired;
                    if (card.seal === "Red" && !card.debuff && has) total += 1;
                    if (has) {
                        for (let m = 0; m < this.jokers.length; m++) {
                            const r = resolveEffectiveJoker(this.jokers, m);
                            if (r && this.jokers[r.idx].id === "j_mime") total += 1;
                        }
                    }
                }
                this.dollars += hDollars;
                rep++;
            }
        }
        const jokerDollars = getJokerDollarBonus(this.jokers, this.jokerEnv());
        if (this.lastHandPlayed) {
            for (let i = 0; i < planetTriggers; i++) {
                this.addConsumable(planetForHand(this.lastHandPlayed));
            }
        }
        const blindDollars = this.chips >= blind.chips ? this.blindReward(blindProto) : 0;
        const handsBonus =
            this.handsLeft > 0 && !(this.challengeRules && this.challengeRules.noExtraHandMoney)
                ? this.handsLeft * this.moneyPerHand
                : 0;
        const discardsBonus =
            this.discardsLeft > 0 && this.moneyPerDiscard !== 0 ? this.discardsLeft * this.moneyPerDiscard : 0;
        let investmentDollars = 0;
        if (this.lastBlindBoss) {
            const keptTags = [];
            for (let i = 0; i < this.tags.length; i++) {
                if (this.tags[i].id === "tag_investment") investmentDollars += 25;
                else keptTags.push(this.tags[i]);
            }
            this.tags = keptTags;
        }
        const anaglyphTag = !!this.deckDef.config.anaglyph && this.lastBlindBoss;
        let interestDollars = 0;
        if (this.dollars >= 5 && !this.noInterest) {
            interestDollars =
                this.interestAmount * Math.min(Math.floor(this.dollars / 5), Math.floor(this.interestCap / 5));
        }
        const totalCashout =
            blindDollars + handsBonus + discardsBonus + jokerDollars + investmentDollars + interestDollars;
        this.pendingCashout = totalCashout;
        this.evalBreakdown = {
            blindProto,
            blindDollars,
            handsLeft: this.handsLeft,
            handsBonus,
            discardsLeft: this.discardsLeft,
            discardsBonus,
            jokerDollars,
            investmentDollars,
            interestDollars,
            totalCashout,
        };
        if (anaglyphTag) addTag(this, "tag_double", null);
        if (blindProto.id === "bl_manacle" && !blindDisabled) this.handSize += 1;
        [this.deck, this.hand, this.discardPile].forEach((arr) => {
            for (let i = 0; i < arr.length; i++) arr[i].debuff = !!arr[i].permaDebuff;
        });
        while (this.hand.length > 0) {
            const c = this.hand.shift();
            if (c) {
                c.faceDown = false;
                c.selected = false;
                this.discardPile.push(c);
            }
        }
        if (blindProto.isBoss) {
            this.ante += 1;
            this.currentVoucher = nextVoucherKey(this, false);
            [this.deck, this.discardPile].forEach((arr) => {
                for (let i = 0; i < arr.length; i++) arr[i].playedThisAnte = false;
            });
        }
        const returned = this.discardPile.splice(0, this.discardPile.length);
        this.deck = returned.concat(this.deck);
        if (this.tempHandsize) {
            this.handSize -= this.tempHandsize;
            this.tempHandsize = null;
        }
        if (this.tempRerollCost !== null) {
            this.tempRerollCost = null;
            calculateRerollCost(this, true);
        }
        this.resetIdolCard();
        this.resetMailRank();
        this.resetAncientCard();
        this.resetCastleCard();
        for (let i = 0; i < this.jokers.length; i++) {
            this.jokers[i].flipped = false;
            this.setJokerDebuffed(i, false);
        }
        this.forcedCard = null;
        this.state = "ROUND_EVAL";
        this.emitEvent("round_win", {
            blindProto,
            round: this.round,
            handsPlayedRound: this.handsPlayedRound,
            discardsUsedRound: this.discardsUsedRound,
            lastHandPlayed: this.lastHandPlayed,
            defeatedAnte,
        });
        if (blindProto.isBoss) {
            this.emitEvent("ante_up", { ante: this.ante });
        }
        if (this.won && blindProto.isBoss && this.ante === WIN_ANTE + 1 && !this.endless) {
            this.emitEvent("win", {
                deckKey: this.deckKey,
                stakeLevel: this.stakeLevel,
                challengeId: this.challengeId,
                seeded: this.seeded,
                round: this.round,
                handsPlayedTotal: this.handsPlayedTotal,
                everHadFiveOrMoreJokers: this.everHadFiveOrMoreJokers,
            });
        }
    }
    cashOut() {
        if (this.state !== "ROUND_EVAL") return { ok: false, error: "Wrong state" };
        this.rng.pseudoshuffle(this.deck, "cashout" + this.ante);
        this.discardsLeft = Math.max(0, this.roundResetsDiscards);
        this.handsLeft = Math.max(1, this.roundResetsHands);
        this.shopFree = false;
        this.shopD6ed = false;
        this.dollars += this.pendingCashout;
        this.pendingCashout = 0;
        this.chips = 0;
        const wasBoss = !!(this.activeBlind && this.activeBlind.proto.isBoss);
        if (this.activeBlind) {
            if (this.activeBlind.id === "bl_small") this.smallDefeated = true;
            else if (this.activeBlind.id === "bl_big") this.bigDefeated = true;
        }
        this.activeBlind = null;
        if (wasBoss) {
            this.blindAnte = this.ante;
            this.blindTagSmall = nextTagKey(this);
            this.blindTagBig = nextTagKey(this);
            this.smallDefeated = false;
            this.bigDefeated = false;
            this.smallSkipped = false;
            this.bigSkipped = false;
            this.bossChoice = getNewBoss(this.rng, this.bossesUsed, this.ante, WIN_ANTE, this.bannedKeys);
            this.bossRerolled = false;
        }
        if (!this.smallDefeated && !this.smallSkipped) this.blindOnDeck = "Small";
        else if (!this.bigDefeated && !this.bigSkipped) this.blindOnDeck = "Big";
        else this.blindOnDeck = "Boss";
        if (this.won && !this.endless) {
            this.state = "WON";
        } else {
            this.state = "SHOP";
            generateShop(this);
        }
        return { ok: true };
    }
    enterEndlessMode() {
        if (this.state !== "WON") return { ok: false, error: "Wrong state" };
        this.endless = true;
        this.state = "SHOP";
        generateShop(this);
        return { ok: true };
    }
    canRerollShop() {
        return (
            this.state === "SHOP" && (this.dollars - this.bankruptAt - this.rerollCost >= 0 || this.rerollCost === 0)
        );
    }
    rerollShop() {
        return rerollShop(this);
    }
    buyShopItem(slot, andUse, targets) {
        return buyShopItem(this, slot, andUse, targets);
    }
    redeemVoucher(slot) {
        return redeemVoucher(this, slot);
    }
    buyPack(slot) {
        return buyPack(this, slot);
    }
    pickPackItem(idx, targets) {
        return pickPackItem(this, idx, targets);
    }
    skipPack() {
        return skipPack(this);
    }
    leaveShop() {
        return leaveShop(this);
    }
    sellJoker(idx) {
        return sellJoker(this, idx);
    }
    sellConsumable(idx) {
        return sellConsumable(this, idx);
    }
    useConsumable(idx, targets) {
        const c = this.consumables[idx];
        if (!c) return { ok: false, error: "Invalid slot" };
        const check = canUseConsumable(this, c.id, targets || []);
        if (!check.ok) return { ok: false, error: check.reason };
        this.consumables.splice(idx, 1);
        if (c.negative) this.consumableSlots -= 1;
        const res = this.useConsumableKeyDirect(c.id, targets || []);
        this.removeUsed(c.id);
        this.emitEvent("discover", { key: c.id, kind: c.set || "Consumable" });
        this.emitEvent("consumable_used", { key: c.id, set: c.set || "Consumable" });
        this.emitEvent("modify_deck", {});
        this.emitEvent("modify_jokers", {});
        return res;
    }
    useConsumableKeyDirect(key, targets) {
        return useConsumableKey(this, key, targets, {
            jokerSellValue: (j) => jokerSellCost(j, this.discountPercent),
            addConsumable: (k) => this.addConsumable(k),
            createConsumableKey: (set, app, s) => createConsumableKey(this, set, app, s),
            createJoker: (r, leg, app, area) => createJokerForRun(this, r, leg, app, area),
            addJoker: (j) => {
                this.addJoker(j);
                if (j && j.id) this.emitEvent("discover", { key: j.id, kind: "Joker" });
            },
            addCopiedJoker: (j) => {
                this.addCopiedJoker(j);
                if (j && j.id) this.emitEvent("discover", { key: j.id, kind: "Joker" });
            },
            removeJokerAt: (i) => this.removeJokerAt(i),
            addUsed: (k) => this.addUsed(k),
            resolveEffective: (i) => resolveEffectiveJoker(this.jokers, i),
        });
    }
    getShopItemCost(item) {
        return shopItemCost(this, item);
    }
    getVoucherCost(key) {
        return voucherCost(this, key);
    }
    getPackCost(offer) {
        return packCost(this, offer);
    }
    getJokerSellValue(j) {
        return jokerSellCost(j, this.discountPercent);
    }
    getConsumableSellValue(c) {
        return consumableSellValue(this, c);
    }
}

// ---- src/ui/renderer.js ----
const UI_TITLE = 0;
const UI_NEW_RUN = 1;
const UI_OPTIONS = 2;
const UI_COLLECTION = 3;
const UI_IN_RUN = 4;
const UI_PAUSE = 5;
const UI_RUN_INFO = 6;
const UI_DECK_VIEW = 7;
const UI_PROFILE = 8;
const ui = {
    screen: UI_TITLE,
    prevScreen: UI_TITLE,
    run: null,
    gameSpeed: 1, // 1, 2, 4
    musicEnabled: true,
    sfxEnabled: true,
    highContrast: false,
    showRunStickers: true,
    saveData: null,
    profile: null,
    saveStatus: "RAM",
    profileCur: 0,
    profileConfirmReset: false,
    unlockToasts: [],
    titleCursor: 0,
    newRunTab: 0, // 0=Standard, 1=Challenges
    challengeIdx: 0,
    setupRow: 0, // 0=Deck, 1=Stake, 2=Seed, 3=Start
    selectedDeckIdx: 0,
    selectedStakeLevel: 1,
    seededMode: false,
    seedChars: ["A", "1", "B", "2", "C", "3", "D", "4"],
    seedCharPos: 0,
    seedEditing: false,
    optionsCursor: 0,
    colTab: 0,
    colCursor: 0,
    colScroll: 0,
    runInfoTab: 0,
    deckViewTab: 0,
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
    bannerText: "",
    bannerColor: null,
    bannerTimer: 0,
    scoringAnim: null,
    discardAnim: null,
    stickCooldown: 0,
    bgTime: 0.0,
    currentBgmName: "",
};
const athenaScreen =
    typeof Screen !== "undefined"
        ? (
(Screen)
          )
        : undefined;
if (athenaScreen) {
    athenaScreen.setParam(athenaScreen.DEPTH_TEST_ENABLE, false);
}
if (typeof Sound !== "undefined") {
    Sound.setVolume(100);
}
function clearScreen(color) {
    if (athenaScreen && athenaScreen.clear) {
        athenaScreen.clear(color);
    }
}
function flipScreen() {
    if (athenaScreen && athenaScreen.flip) {
        athenaScreen.flip();
    }
}
let nextSfxCh = 0;
function loadSfxSafe(name) {
    if (typeof Sound === "undefined" || !Sound.Sfx) return null;
    try {
        return Sound.Sfx("sounds/" + name + ".adp");
    } catch (_e) {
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
    silence: loadSfxSafe("silence"),
};
function playSfx(key) {
    if (!ui.sfxEnabled) return;
    const s = SFX[key];
    if (!s) return;
    try {
        const ch = nextSfxCh;
        nextSfxCh = (nextSfxCh + 1) % 8;
        s.play(ch);
    } catch (_e) {}
}
function playMusic(filename) {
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
function stopMusic() {
    ui.currentBgmName = "";
    if (SFX.silence) {
        try {
            SFX.silence.play(20);
        } catch (_e) {}
    }
}
const font =
    typeof Font !== "undefined"
        ? new ((Font))("fonts/m6x11plus.ttf")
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
function mkCol(r, g, b, a) {
    const colorApi =
        typeof Color !== "undefined"
            ? (
(Color)
              )
            : null;
    if (colorApi && colorApi.new) {
        return colorApi.new(r, g, b, a);
    }
    return { r, g, b, a };
}
const COL_WHITE = mkCol(255, 255, 255, 128);
const COL_BLACK = mkCol(12, 16, 18, 128);
const COL_HUD_BG = mkCol(26, 35, 39, 128);
const COL_HUD_BORDER = mkCol(217, 130, 43, 128);
const COL_HUD_BOX = mkCol(40, 52, 58, 128);
const COL_HUD_WELL = mkCol(18, 24, 27, 128);
const COL_DARK_PANEL = mkCol(26, 35, 39, 125);
const COL_INNER_PANEL = mkCol(38, 50, 56, 125);
const COL_FELT_TRAY = mkCol(14, 30, 25, 64);
const COL_MODAL_SCRIM = mkCol(6, 10, 14, 106);
const COL_BAR_BG = mkCol(14, 18, 22, 126);
const COL_CARD_WHITE = mkCol(248, 246, 240, 128);
const COL_CARD_DIM = mkCol(140, 138, 134, 128);
const COL_CARD_FOIL = mkCol(216, 232, 255, 128);
const COL_CARD_HOLO = mkCol(252, 218, 248, 128);
const COL_CARD_NEG = mkCol(46, 54, 88, 128);
const COL_CARD_POLY_CYCLE = [
    mkCol(255, 224, 230, 128),
    mkCol(255, 244, 212, 128),
    mkCol(220, 252, 228, 128),
    mkCol(214, 242, 255, 128),
    mkCol(234, 222, 255, 128),
    mkCol(255, 222, 248, 128),
];
const COL_GLASS_BACK = mkCol(186, 226, 248, 68);
const COL_CHIPS = mkCol(0, 157, 255, 128);
const COL_MULT = mkCol(254, 95, 85, 128);
const COL_GOLD = mkCol(243, 183, 27, 128);
const COL_BIG_BLIND = mkCol(184, 134, 11, 128);
const COL_BOSS_BLIND = mkCol(180, 68, 48, 128);
const COL_GREEN = mkCol(68, 168, 110, 128);
const COL_PURPLE = mkCol(138, 102, 224, 128);
const COL_ORANGE = mkCol(255, 154, 0, 128);
const COL_GRAY = mkCol(165, 175, 182, 128);
const COL_DIM = mkCol(90, 102, 108, 128);
const COL_SHADOW = mkCol(0, 0, 0, 82);
const COL_SLOT_DASH = mkCol(60, 74, 80, 96);
const COL_SUIT_SPADES = mkCol(56, 74, 108, 128);
const COL_SUIT_HEARTS = mkCol(235, 68, 68, 128);
const COL_SUIT_CLUBS = mkCol(38, 140, 104, 128);
const COL_SUIT_DIAMONDS = mkCol(244, 152, 42, 128);
const COL_SUIT_DIAMONDS_DK = mkCol(198, 92, 12, 128);
const COL_SUIT_SPADES_LT = mkCol(120, 168, 245, 128);
const COL_SUIT_CLUBS_LT = mkCol(78, 198, 152, 128);
const COL_HC_SPADES = mkCol(79, 49, 185, 128);
const COL_HC_SPADES_LT = mkCol(152, 132, 240, 128);
const COL_HC_HEARTS = mkCol(248, 59, 47, 128);
const COL_HC_CLUBS = mkCol(0, 142, 230, 128);
const COL_HC_CLUBS_DK = mkCol(0, 114, 196, 128);
const COL_HC_DIAMONDS = mkCol(226, 144, 0, 128);
const COL_HC_DIAMONDS_DK = mkCol(196, 108, 0, 128);
const COL_CARD_PLAYED_BG = mkCol(58, 66, 72, 128);
const COL_CARD_PLAYED_FG = mkCol(118, 126, 132, 128);
const COL_ENH_GLASS = mkCol(160, 224, 248, 128);
const COL_ENH_STEEL = mkCol(164, 174, 186, 128);
const COL_ENH_STONE = mkCol(124, 132, 140, 128);
const COL_ENH_GOLD_BG = mkCol(250, 228, 134, 128);
const TEX_NORMAL = mkCol(128, 128, 128, 128);
const TEX_DIMMED = mkCol(64, 64, 70, 128);
const TEX_FOIL = mkCol(104, 144, 196, 128);
const TEX_HOLO = mkCol(182, 104, 172, 128);
const TEX_POLY = mkCol(175, 160, 100, 128);
const TEX_NEGATIVE = mkCol(58, 72, 124, 128);
const TEX_POLY_CYCLE = [
    mkCol(182, 124, 136, 128),
    mkCol(182, 166, 106, 128),
    mkCol(116, 178, 132, 128),
    mkCol(110, 162, 192, 128),
    mkCol(148, 120, 190, 128),
    mkCol(186, 118, 172, 128),
];
const COL_ED_FOIL_RIM = mkCol(120, 200, 255, 128);
const COL_ED_FOIL_SHINE = mkCol(175, 228, 255, 50);
const COL_ED_HOLO_RIM = mkCol(255, 102, 204, 128);
const COL_ED_HOLO_SHINE = mkCol(255, 132, 210, 52);
const COL_ED_NEG_RIM = mkCol(96, 178, 255, 128);
const COL_ED_NEG_SHINE = mkCol(70, 128, 220, 54);
const COL_ED_POLY_RIM_CYCLE = [
    mkCol(255, 104, 118, 128),
    mkCol(255, 202, 72, 128),
    mkCol(92, 232, 148, 128),
    mkCol(82, 198, 255, 128),
    mkCol(174, 118, 255, 128),
    mkCol(255, 118, 224, 128),
];
const COL_ED_POLY_SHINE_CYCLE = [
    mkCol(255, 128, 140, 54),
    mkCol(255, 214, 96, 54),
    mkCol(118, 240, 168, 54),
    mkCol(108, 210, 255, 54),
    mkCol(186, 140, 255, 54),
    mkCol(255, 140, 230, 54),
];
const BG_LAYER2_COL = mkCol(128, 128, 128, 56);
const BG_LAYER3_COL = mkCol(128, 128, 128, 36);
const RARITY_COLORS = [
    COL_CHIPS, // 1 Common
    COL_GREEN, // 2 Uncommon
    COL_MULT, // 3 Rare
    COL_PURPLE, // 4 Legendary
];
const STAKE_COLORS = [
    COL_WHITE, // 1 White
    COL_MULT, // 2 Red
    COL_GREEN, // 3 Green
    COL_GRAY, // 4 Black
    COL_CHIPS, // 5 Blue
    COL_PURPLE, // 6 Purple
    COL_ORANGE, // 7 Orange
    COL_GOLD, // 8 Gold
];
const DECK_SRC_W = 50;
const DECK_SRC_H = 68;
const ENH_SRC_W = 36;
const ENH_SRC_H = 48;
const JOKER_SRC_W = 34;
const JOKER_SRC_H = 50;
const SHOP_SRC_W = 38;
const SHOP_SRC_H = 52;
const TAROT_SRC_W = 32;
const TAROT_SRC_H = 42;
const BLIND_SRC_W = 44;
const BLIND_SRC_H = 44;
const TAG_SRC_W = 34;
const TAG_SRC_H = 34;
const CHIP_SRC_W = 32;
const CHIP_SRC_H = 32;
const TEX_FILTER_LINEAR = typeof LINEAR !== "undefined" ? LINEAR : 1;
const TEX_FILTER_NEAREST = typeof NEAREST !== "undefined" ? NEAREST : 0;
function loadTexSafe(path, linear) {
    if (typeof Image === "undefined") return null;
    try {
        const ImageCtor = ((Image));
        const img = new ImageCtor(path);
        img.filter = linear ? TEX_FILTER_LINEAR : TEX_FILTER_NEAREST;
        return img;
    } catch (_e) {
        return null;
    }
}
const TEX = {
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
const LOC_BY_ID = Object.create(null);
function registerLocList(arr) {
    if (!arr) return;
    for (let i = 0; i < arr.length; i++) {
        if (arr[i] && arr[i].id) LOC_BY_ID[arr[i].id] = arr[i];
    }
}
function initLocalizationIndex(locData = {}) {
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
            let lines = [];
            if (Array.isArray(entry)) {
                lines = entry;
            } else if (entry && typeof entry === "object") {
                const obj =
(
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
const DECK_UNLOCK_TABLE = DECK_UNLOCK_DESC_EN;
function locUnlockText(id) {
    const it = LOC_BY_ID[id];
    if (it) {
        const lines = it.unlock_en && it.unlock_en.length > 0 ? it.unlock_en : it.unlock;
        if (lines && lines.length > 0) return lines;
    }
    if (DECK_UNLOCK_TABLE[id]) return DECK_UNLOCK_TABLE[id];
    return ["Locked"];
}
function locChallengeRuleText(rule, isCustom) {
    return formatChallengeRuleText(rule, isCustom, LOC_BY_ID);
}
function locName(id, fallback) {
    const it = LOC_BY_ID[id];
    if (!it) return fallback || id || "";
    return it.name_en || it.name || fallback || id || "";
}
function locDesc(id, runObj, fallbackLines) {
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
function locRarityName(rarity) {
    if (rarity === 1) return "Common";
    if (rarity === 2) return "Uncommon";
    if (rarity === 3) return "Rare";
    if (rarity === 4) return "Legendary";
    return "";
}
function formatNumber(n) {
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
const EDITION_NAME_EN = {
    foil: "Foil",
    holo: "Holographic",
    polychrome: "Polychrome",
    negative: "Negative",
};
const ENHANCEMENT_TABLE = ENHANCEMENTS;
function formatCardTitle(card, revealFaceDown) {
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
function formatCardEffects(card, revealFaceDown) {
    if (!card || (card.faceDown && !revealFaceDown)) return "";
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
function formatJokerModifiers(joker) {
    if (!joker || joker.flipped) return "";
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
function showBanner(text, color, duration = 110) {
    ui.bannerText = text || "";
    ui.bannerColor = color || COL_GOLD;
    ui.bannerTimer = duration;
}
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
    down: { gx: 1, gy: 3 },
};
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
((Font)).ALIGN_LEFT !== undefined
        ? (((Font)).ALIGN_LEFT)
        : 0;
const ALIGN_LEFT = 0;
const ALIGN_CENTER = 1;
const ALIGN_HCENTER = 1;
const ALIGN_RIGHT = 2;
const TEXT_ALIGN_LEFT = 0;
const TEXT_ALIGN_CENTER = 1;
const TEXT_ALIGN_RIGHT = 2;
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
        leadPx,
        trimmed: core,
    };
    textMeasureCache[key] = res;
    textMeasureCacheCount++;
    return res;
}
function drawPadIcon(icon, x, y, size) {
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
function tokenizeButtonText(str) {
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
function measureTextWidth(text, scale) {
    const sc = scale || 0.85;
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
function fitTextScale(text, maxW, baseScale, minScale) {
    const base = baseScale || 0.8;
    const minS = minScale || 0.42;
    if (!maxW || maxW <= 0) return base;
    const w = measureTextWidth(text, base);
    if (w <= maxW) return base;
    let sc = Math.max(minS, base * (maxW / Math.max(1, w)) * 0.97);
    while (sc > minS + 0.01 && measureTextWidth(text, sc) > maxW) {
        sc = Math.max(minS, sc - 0.03);
    }
    return sc;
}
function drawFittedText(x, y, text, scale, color, align, maxW, minScale) {
    const sc = fitTextScale(text, maxW, scale, minScale);
    drawText(x, y, text, sc, color, align);
    return sc;
}
function drawBoxText(boxX, boxY, boxW, boxH, text, scale, color, align, padX) {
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
function drawText(x, y, text, scale, color, align) {
    const sc = scale || 0.85;
    font.scale = sc;
    const fgCol = color || COL_WHITE;
    font.align = FONT_NATIVE_ALIGN_LEFT;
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
function wrapLinesAtScale(text, maxW, sc) {
    const paragraphs = String(text || "").split("\n");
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
function drawWrappedText(x, y, maxW, lineH, maxLines, text, scale, color, align) {
    const sc = scale || 0.72;
    const lines = wrapLinesAtScale(text, maxW, sc);
    const count = Math.min(maxLines || 2, lines.length);
    for (let i = 0; i < count; i++) {
        drawText(x, y + i * lineH, lines[i], sc, color, align);
    }
    return count;
}
function drawWrappedTextFit(x, y, maxW, maxH, text, startScale, minScale, color, align) {
    const startSc = startScale || 0.7;
    const minSc = minScale || 0.42;
    const str = String(text || "").replace(/[^\x00-\xFF]/g, "-");
    if (str.length === 0) return 0;
    let chosenSc = minSc;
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
function drawRect(x, y, w, h, col) {
    if (typeof Draw !== "undefined" && Draw.rect) {
        Draw.rect(x, y, w, h, col);
    }
}
function drawTile(img, gx, gy, cellW, cellH, dx, dy, dw, dh, col, angle) {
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
function drawRoundedFill(x, y, w, h, col) {
    drawRect(x, y, w, h, col);
}
function drawCardFill(x, y, w, h, col) {
    drawRect(x, y, w, h, col);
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
function drawPanel(x, y, w, h, fillCol, borderCol) {
    drawRoundedBox(x, y, w, h, fillCol, borderCol, false);
}
function drawSwirlBackground(theme) {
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
function drawBottomControlsBar(items) {
    drawRect(0, 414, 640, 34, COL_BAR_BG);
    drawRect(0, 414, 640, 2, COL_GOLD);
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
function drawActiveBanner() {
    if (ui.bannerTimer <= 0 || !ui.bannerText) return;
    ui.bannerTimer--;
    const by = ui.screen === UI_TITLE ? 374 : 8;
    drawRoundedBox(130, by, 380, 28, COL_HUD_BG, ui.bannerColor || COL_GOLD, false);
    drawBoxText(130, by, 380, 28, ui.bannerText, 0.76, ui.bannerColor || COL_GOLD, ALIGN_HCENTER, 10);
}
const SEAL_ATLAS_POS = {
    Gold: { gx: 2, gy: 0 },
    Purple: { gx: 4, gy: 4 },
    Red: { gx: 5, gy: 4 },
    Blue: { gx: 6, gy: 4 },
};
const SUIT_ROW_TABLE = SUIT_ROW;
function drawDeckBackSprite(deckId, x, y, w, h) {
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
function getEditionCycleIdx(phase) {
    return Math.abs(Math.floor(ui.bgTime * 3.5 + (phase || 0))) % 6;
}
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
    drawRect(dx, dy, dw, 2, rimCol);
    drawRect(dx, dy + dh - 2, dw, 2, rimCol);
    drawRect(dx, dy, 2, dh, rimCol);
    drawRect(dx + dw - 2, dy, 2, dh, rimCol);
    const innerH = dh - 4;
    const bandH = Math.max(4, Math.floor(innerH * 0.24));
    const travel = Math.max(1, innerH - bandH);
    const wave = (Math.sin(ui.bgTime * 2.6 + (phase || 0)) + 1) * 0.5;
    const sy = dy + 2 + Math.round(wave * travel);
    drawRect(dx + 2, sy, dw - 4, bandH, shineCol);
}
function drawPlayingCardSprite(card, runObj, x, y, w, h, dimmed, revealFaceDown) {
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
    if (card.enhancement !== "m_stone") {
        const col = card.col !== undefined ? card.col : 0;
        const row = card.row !== undefined ? card.row : SUIT_ROW_TABLE[card.suit] || 0;
        const isLow = col < 7;
        const useHc = ui.highContrast && TEX.deckHc0 && TEX.deckHc1;
        const dTex = isLow ? (useHc ? TEX.deckHc0 : TEX.deck0) : useHc ? TEX.deckHc1 : TEX.deck1;
        const dCol = isLow ? col : col - 7;
        drawTile(dTex, dCol, row, DECK_SRC_W, DECK_SRC_H, dx, dy, dw, dh, dimmed ? TEX_DIMMED : edTint, 0);
    }
    if (card.edition && !dimmed) {
        drawEditionOverlay(card.edition, dx, dy, dw, dh, dx * 0.04);
    }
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
    if (card.debuff) {
        drawRoundedBox(dx + dw / 2 - 9, dy + dh / 2 - 9, 18, 18, COL_HUD_WELL, COL_MULT, true);
        drawText(dx + dw / 2, dy + dh / 2 - 8, "X", 0.72, COL_MULT, ALIGN_HCENTER);
    }
}
const STAKE_STICKER_POS = [
    { gx: 1, gy: 0 }, // 1 White
    { gx: 2, gy: 0 }, // 2 Red
    { gx: 3, gy: 0 }, // 3 Green
    { gx: 0, gy: 1 }, // 4 Black
    { gx: 4, gy: 0 }, // 5 Blue
    { gx: 1, gy: 1 }, // 6 Purple
    { gx: 2, gy: 1 }, // 7 Orange
    { gx: 3, gy: 1 }, // 8 Gold
];
function drawStakeStickerSprite(stakeLevel, x, y, w, h) {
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
function drawJokerSprite(joker, x, y, w, h, opts) {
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
    if (opts && opts.stakeSticker && opts.stakeSticker > 0) {
        drawStakeStickerSprite(opts.stakeSticker, dx, dy, dw, dh);
    }
    if (TEX.stickers) {
        if (joker.eternal) {
            drawTile(TEX.stickers, 0, 0, JOKER_SRC_W, JOKER_SRC_H, dx, dy, dw, dh, TEX_NORMAL, 0);
        } else if (joker.perishTally !== null && joker.perishTally !== undefined) {
            drawTile(TEX.stickers, 0, 2, JOKER_SRC_W, JOKER_SRC_H, dx, dy, dw, dh, TEX_NORMAL, 0);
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
function drawConsumableSprite(item, x, y, w, h) {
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
        const bobY = Math.round(Math.sin(ui.bgTime * 4.0) * 2);
        drawTile(TEX.tarots, 9, 5, TAROT_SRC_W, TAROT_SRC_H, dx, dy + bobY, w, h, TEX_NORMAL, 0);
    }
}
function drawVoucherSprite(voucherDef, x, y, w, h) {
    if (!voucherDef) return;
    drawRect(x + 3, y + 4, w, h, COL_SHADOW);
    drawTile(TEX.vouchers, voucherDef.gx || 0, voucherDef.gy || 0, SHOP_SRC_W, SHOP_SRC_H, x, y, w, h, TEX_NORMAL, 0);
}
function drawBoosterSprite(boosterDef, x, y, w, h) {
    if (!boosterDef) return;
    drawRect(x + 3, y + 4, w, h, COL_SHADOW);
    drawTile(TEX.boosters, boosterDef.gx || 0, boosterDef.gy || 0, SHOP_SRC_W, SHOP_SRC_H, x, y, w, h, TEX_NORMAL, 0);
}
function drawBlindSprite(blindIdOrProto, x, y, size) {
    const p = typeof blindIdOrProto === "string" ? BLIND_BY_ID[blindIdOrProto] : blindIdOrProto;
    const gx = p ? p.gx || 0 : 0;
    const gy = p ? p.gy || 0 : 0;
    drawTile(TEX.blinds, gx, gy, BLIND_SRC_W, BLIND_SRC_H, x + 1, y + 2, size, size, COL_SHADOW, 0);
    drawTile(TEX.blinds, gx, gy, BLIND_SRC_W, BLIND_SRC_H, x, y, size, size, TEX_NORMAL, 0);
}
function drawTagSprite(tagDef, x, y, size) {
    if (!tagDef) return;
    drawTile(TEX.tags, tagDef.gx || 0, tagDef.gy || 0, TAG_SRC_W, TAG_SRC_H, x + 1, y + 2, size, size, COL_SHADOW, 0);
    drawTile(TEX.tags, tagDef.gx || 0, tagDef.gy || 0, TAG_SRC_W, TAG_SRC_H, x, y, size, size, TEX_NORMAL, 0);
}
function drawStakeChipSprite(stakeLevel, x, y, size) {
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

// ---- src/ui/menus.js ----
const SEED_ALPHABET = "123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
function syncSettingsAndSave() {
    if (!ui.saveData) return;
    if (!ui.saveData.settings) {
        ui.saveData.settings = {
            gameSpeed: ui.gameSpeed,
            musicOn: !!ui.musicEnabled,
            sfxOn: !!ui.sfxEnabled,
            highContrast: !!ui.highContrast,
            showRunStickers: !!ui.showRunStickers,
        };
    } else {
        ui.saveData.settings.gameSpeed = ui.gameSpeed;
        ui.saveData.settings.musicOn = !!ui.musicEnabled;
        ui.saveData.settings.sfxOn = !!ui.sfxEnabled;
        ui.saveData.settings.highContrast = !!ui.highContrast;
        ui.saveData.settings.showRunStickers = !!ui.showRunStickers;
    }
    persistSaveData(ui.saveData);
    ui.saveStatus = getLastSaveStatus();
}
function drawTitleScreen() {
    drawSwirlBackground(0);
    const prof = ui.profile;
    const metrics = computeProgressMetrics(prof);
    const profName = prof ? prof.name : "P1";
    drawRoundedBox(14, 12, 192, 42, COL_HUD_BG, COL_GOLD, true);
    const badge = prof && prof.allUnlocked ? " [ALL]" : " [" + ui.saveStatus + "]";
    drawBoxText(20, 14, 180, 18, "[Tri] " + profName + badge, 0.58, COL_GOLD, TEXT_ALIGN_LEFT, 2);
    drawBoxText(
        20,
        33,
        180,
        18,
        "C+ " + metrics.deckStickers + "/120  C++ " + metrics.jokerStickers + "/1200",
        0.5,
        COL_WHITE,
        TEXT_ALIGN_LEFT,
        2
    );
    const bob = Math.sin(ui.bgTime * 2.0) * 4;
    if (TEX.logo) {
        const logoImg = TEX.logo;
        logoImg.startx = 0;
        logoImg.starty = 0;
        logoImg.endx = 260;
        logoImg.endy = 168;
        logoImg.width = 210;
        logoImg.height = 134;
        logoImg.angle = 0.0;
        logoImg.color = TEX_NORMAL;
        logoImg.draw(215, Math.round(10 + bob));
    }
    drawText(320, 150, "PLAYSTATION 2 EDITION  |  PS2", 0.7, COL_GOLD, TEXT_ALIGN_CENTER);
    const buttons = [
        { label: "PLAY", fill: COL_CHIPS },
        { label: "OPTIONS", fill: COL_ORANGE },
        { label: "COLLECTION", fill: COL_GREEN },
        { label: "PROFILE: " + profName, fill: COL_PURPLE },
    ];
    for (let i = 0; i < buttons.length; i++) {
        const sel = ui.titleCursor === i;
        const bx = sel ? 196 : 210;
        const bw = sel ? 248 : 220;
        const by = 176 + i * 48;
        const bh = 38;
        drawPanel(bx, by, bw, bh, sel ? buttons[i].fill : COL_DARK_PANEL, sel ? COL_GOLD : COL_DIM);
        drawBoxText(
            bx,
            by,
            bw,
            bh,
            buttons[i].label,
            sel ? 0.94 : 0.82,
            sel ? COL_WHITE : COL_GRAY,
            TEXT_ALIGN_CENTER,
            10
        );
    }
    drawText(320, 384, "15 Decks  |  8 Stakes  |  150 Jokers  |  20 Challenges", 0.64, COL_GRAY, TEXT_ALIGN_CENTER);
    drawBottomControlsBar([
        { btn: "up", label: "Move" },
        { btn: "cross", label: "Select" },
        { btn: "triangle", label: "Profile" },
    ]);
}
function handleTitleInput(pad, nav) {
    if (nav.up(pad)) {
        ui.titleCursor = (ui.titleCursor + 3) % 4;
        playSfx("card1");
    } else if (nav.down(pad)) {
        ui.titleCursor = (ui.titleCursor + 1) % 4;
        playSfx("card1");
    } else if (pad.justPressed(Pads.TRIANGLE)) {
        ui.profileCur = ui.saveData ? ui.saveData.activeProfile : 0;
        ui.profileConfirmReset = false;
        ui.optionsCursor = 0;
        ui.screen = UI_PROFILE;
        playSfx("button");
    } else if (pad.justPressed(Pads.CROSS) || pad.justPressed(Pads.START)) {
        playSfx("button");
        if (ui.titleCursor === 0) {
            ui.newRunTab = 0;
            ui.setupRow = 0;
            ui.seedEditing = false;
            ui.screen = UI_NEW_RUN;
        } else if (ui.titleCursor === 1) {
            ui.prevScreen = UI_TITLE;
            ui.optionsCursor = 0;
            ui.screen = UI_OPTIONS;
        } else if (ui.titleCursor === 2) {
            ui.colTab = 0;
            ui.colCursor = 0;
            ui.colScroll = 0;
            ui.screen = UI_COLLECTION;
        } else {
            ui.profileCur = ui.saveData ? ui.saveData.activeProfile : 0;
            ui.profileConfirmReset = false;
            ui.optionsCursor = 0;
            ui.screen = UI_PROFILE;
        }
    }
}
function drawProfileScreen() {
    drawSwirlBackground(1);
    drawPanel(26, 14, 588, 392, COL_DARK_PANEL, COL_GOLD);
    drawText(320, 22, "PLAYER PROFILES", 1.0, COL_GOLD, TEXT_ALIGN_CENTER);
    const saveData = ui.saveData;
    const profiles = saveData ? saveData.profiles : [ui.profile];
    for (let i = 0; i < 3; i++) {
        const p = profiles[i] || profiles[0];
        const px = 44 + i * 188;
        const py = 54;
        const selected = ui.profileCur === i;
        const isActive = saveData && saveData.activeProfile === i;
        drawRoundedBox(
            px,
            py,
            176,
            52,
            selected ? COL_HUD_BOX : COL_INNER_PANEL,
            selected ? COL_GOLD : isActive ? COL_GREEN : COL_DIM,
            true
        );
        const title = (p ? p.name : "P" + (i + 1)) + (isActive ? " (ACTIVE)" : "");
        drawBoxText(px + 6, py + 4, 164, 22, title, 0.72, isActive ? COL_GREEN : COL_WHITE, TEXT_ALIGN_CENTER, 4);
        const m = computeProgressMetrics(p);
        const sub = p && p.allUnlocked ? "Unlock All" : "C+ " + m.deckStickers + "/120  Ch " + m.challengesDone + "/20";
        drawBoxText(px + 6, py + 27, 164, 20, sub, 0.54, COL_GOLD, TEXT_ALIGN_CENTER, 4);
    }
    const targetProf = profiles[ui.profileCur] || profiles[0];
    const m = computeProgressMetrics(targetProf);
    drawPanel(44, 116, 552, 134, COL_INNER_PANEL, COL_DIM);
    drawText(58, 122, "COMPLETION PROGRESS  [" + ui.saveStatus + "]", 0.68, COL_GOLD, TEXT_ALIGN_LEFT);
    const statRows = [
        {
            label: "Completionist+ (Decks x Stakes)",
            val: m.deckStickers + " / " + m.deckStickersMax,
            col: m.completionistPlus ? COL_GOLD : COL_CHIPS,
        },
        {
            label: "Completionist++ (Jokers x Stakes)",
            val: m.jokerStickers + " / " + m.jokerStickersMax,
            col: m.completionistPlusPlus ? COL_GOLD : COL_MULT,
        },
        { label: "Challenges Completed", val: m.challengesDone + " / " + m.challengesMax, col: COL_GREEN },
        {
            label: "Unlocked (Decks / Jokers / Vouch.)",
            val: m.decksUnlocked + "/15  |  " + m.jokersUnlocked + "/150  |  " + m.vouchersUnlocked + "/32",
            col: COL_WHITE,
        },
    ];
    for (let r = 0; r < statRows.length; r++) {
        const sy = 148 + r * 24;
        drawRoundedBox(56, sy, 528, 21, COL_HUD_WELL, COL_DIM, true);
        drawBoxText(64, sy, 320, 21, statRows[r].label, 0.56, COL_GRAY, TEXT_ALIGN_LEFT, 4);
        drawBoxText(384, sy, 192, 21, statRows[r].val, 0.58, statRows[r].col, TEXT_ALIGN_RIGHT, 4);
    }
    const actions = [
        {
            label:
                saveData && saveData.activeProfile === ui.profileCur
                    ? "Use This Profile (Active)"
                    : "Load / Activate Profile",
            col: COL_CHIPS,
        },
        {
            label: "Unlock All: " + (targetProf && targetProf.allUnlocked ? "ON (Achievements Off)" : "OFF"),
            col: targetProf && targetProf.allUnlocked ? COL_ORANGE : COL_GREEN,
        },
        {
            label: ui.profileConfirmReset ? "CONFIRM RESET? Press [X] again" : "Reset Profile Progress",
            col: COL_MULT,
        },
    ];
    for (let a = 0; a < actions.length; a++) {
        const ay = 262 + a * 42;
        const active = ui.optionsCursor === a;
        drawRoundedBox(70, ay, 500, 34, active ? COL_HUD_BOX : COL_INNER_PANEL, active ? COL_GOLD : COL_DIM, true);
        drawBoxText(70, ay, 500, 34, actions[a].label, 0.72, actions[a].col, TEXT_ALIGN_CENTER, 8);
    }
    drawBottomControlsBar([
        { btn: "left", label: "Slot P1-P3" },
        { btn: "up", label: "Action" },
        { btn: "cross", label: "Confirm" },
        { btn: "circle", label: "Back" },
    ]);
}
function handleProfileInput(pad, nav) {
    if (!ui.saveData) return;
    if (nav.left(pad) || pad.justPressed(Pads.L1)) {
        ui.profileCur = (ui.profileCur + 2) % 3;
        ui.profileConfirmReset = false;
        playSfx("card1");
    } else if (nav.right(pad) || pad.justPressed(Pads.R1)) {
        ui.profileCur = (ui.profileCur + 1) % 3;
        ui.profileConfirmReset = false;
        playSfx("card1");
    } else if (nav.up(pad)) {
        ui.optionsCursor = (ui.optionsCursor + 2) % 3;
        ui.profileConfirmReset = false;
        playSfx("card1");
    } else if (nav.down(pad)) {
        ui.optionsCursor = (ui.optionsCursor + 1) % 3;
        ui.profileConfirmReset = false;
        playSfx("card1");
    } else if (pad.justPressed(Pads.CROSS)) {
        const target = ui.saveData.profiles[ui.profileCur];
        if (ui.optionsCursor === 0) {
            ui.saveData.activeProfile = ui.profileCur;
            ui.profile = target;
            persistSaveData(ui.saveData);
            ui.saveStatus = getLastSaveStatus();
            playSfx("button");
            showBanner("Active profile: " + target.name, COL_GOLD, 90);
        } else if (ui.optionsCursor === 1) {
            const on = toggleProfileUnlockAll(target);
            if (ui.saveData.activeProfile === ui.profileCur) ui.profile = target;
            persistSaveData(ui.saveData);
            ui.saveStatus = getLastSaveStatus();
            playSfx("button");
            showBanner(on ? "Unlock All: ON" : "Unlock All: OFF", COL_ORANGE, 90);
        } else if (ui.optionsCursor === 2) {
            if (!ui.profileConfirmReset) {
                ui.profileConfirmReset = true;
                playSfx("highlight1");
            } else {
                resetProfile(ui.saveData, ui.profileCur);
                if (ui.saveData.activeProfile === ui.profileCur) {
                    ui.profile = ui.saveData.profiles[ui.profileCur];
                }
                ui.profileConfirmReset = false;
                ui.selectedDeckIdx = 0;
                ui.selectedStakeLevel = 1;
                persistSaveData(ui.saveData);
                ui.saveStatus = getLastSaveStatus();
                playSfx("cancel");
                showBanner("Profile reset!", COL_MULT, 90);
            }
        }
    } else if (pad.justPressed(Pads.CIRCLE)) {
        ui.profileConfirmReset = false;
        playSfx("cancel");
        ui.screen = UI_TITLE;
    }
}
function drawNewRunScreen() {
    drawSwirlBackground(0);
    drawPanel(24, 10, 592, 398, COL_DARK_PANEL, COL_GOLD);
    drawText(42, 16, "NEW RUN", 0.88, COL_GOLD, TEXT_ALIGN_LEFT);
    const tabs = ["STANDARD", "CHALLENGES (20)"];
    for (let t = 0; t < 2; t++) {
        const tx = t === 0 ? 318 : 458;
        const tw = t === 0 ? 132 : 144;
        const active = ui.newRunTab === t;
        drawRoundedBox(tx, 15, tw, 24, active ? COL_GOLD : COL_INNER_PANEL, active ? COL_WHITE : COL_DIM, true);
        drawBoxText(tx, 15, tw, 24, tabs[t], 0.58, active ? COL_BLACK : COL_GRAY, TEXT_ALIGN_CENTER, 4);
    }
    if (ui.newRunTab === 1) {
        drawNewRunChallengesTab();
        return;
    }
    const prof = ui.profile;
    const deckDef = DECK_DEFS[ui.selectedDeckIdx] || DECK_DEFS[0];
    const stakeDef = STAKE_DEFS[ui.selectedStakeLevel - 1] || STAKE_DEFS[0];
    const deckUnlocked = isKeyUnlocked(prof, deckDef.id);
    const deckMaxStake = getDeckMaxStake(prof, deckDef.id);
    const stakeUnlocked = isStakeUnlockedForDeck(prof, deckDef.id, ui.selectedStakeLevel);
    const row0Active = ui.setupRow === 0;
    drawPanel(40, 48, 560, 120, COL_INNER_PANEL, row0Active ? COL_GOLD : COL_DIM);
    drawText(
        54,
        53,
        "DECK (" + (ui.selectedDeckIdx + 1) + "/" + DECK_DEFS.length + ")",
        0.68,
        row0Active ? COL_GOLD : COL_GRAY,
        TEXT_ALIGN_LEFT
    );
    if (row0Active) {
        drawText(586, 53, "< [Left / Right] >", 0.6, COL_GOLD, TEXT_ALIGN_RIGHT);
    }
    if (deckUnlocked) {
        drawDeckBackSprite(deckDef.id, 56, 78, 54, 74);
        if (deckMaxStake > 0) drawStakeStickerSprite(deckMaxStake, 56, 78, 54, 74);
    } else {
        drawRect(56, 78, 54, 74, COL_HUD_WELL);
        drawRoundedBox(56, 78, 54, 74, COL_HUD_WELL, COL_MULT, true);
        drawBoxText(56, 78, 54, 74, "LOCK", 0.64, COL_MULT, TEXT_ALIGN_CENTER, 4);
    }
    drawFittedText(
        124,
        74,
        deckUnlocked ? locName(deckDef.id, deckDef.name) : locName(deckDef.id, deckDef.name) + "  [LOCKED]",
        0.88,
        deckUnlocked ? COL_WHITE : COL_MULT,
        TEXT_ALIGN_LEFT,
        458,
        0.6
    );
    const dDesc = deckUnlocked ? locDesc(deckDef.id, null, [deckDef.name]) : locUnlockText(deckDef.id);
    drawWrappedTextFit(
        124,
        106,
        458,
        54,
        dDesc.join(" "),
        0.66,
        0.46,
        deckUnlocked ? COL_GRAY : COL_GOLD,
        TEXT_ALIGN_LEFT
    );
    const row1Active = ui.setupRow === 1;
    drawPanel(40, 176, 560, 98, COL_INNER_PANEL, row1Active ? COL_GOLD : COL_DIM);
    drawText(
        54,
        181,
        "STAKE (" + ui.selectedStakeLevel + "/" + STAKE_DEFS.length + ")",
        0.68,
        row1Active ? COL_GOLD : COL_GRAY,
        TEXT_ALIGN_LEFT
    );
    for (let s = 0; s < STAKE_DEFS.length; s++) {
        const cx = 336 + s * 30;
        const cy = 180;
        const stUnl = isStakeUnlockedForDeck(prof, deckDef.id, s + 1);
        if (s + 1 === ui.selectedStakeLevel) {
            drawRoundedBox(cx - 2, cy - 2, 26, 26, COL_HUD_WELL, stUnl ? COL_GOLD : COL_MULT, true);
        }
        drawStakeChipSprite(s + 1, cx, cy, 22);
        if (!stUnl) {
            drawRoundedBox(cx + 4, cy + 4, 14, 14, COL_MODAL_SCRIM, COL_MULT, true);
            drawBoxText(cx + 4, cy + 4, 14, 14, "x", 0.44, COL_MULT, TEXT_ALIGN_CENTER, 1);
        }
    }
    drawStakeChipSprite(ui.selectedStakeLevel, 60, 214, 42);
    const sCol = stakeUnlocked ? STAKE_COLORS[ui.selectedStakeLevel - 1] || COL_WHITE : COL_MULT;
    drawFittedText(
        118,
        202,
        locName(stakeDef.id, stakeDef.name) + (stakeUnlocked ? "" : "  [LOCKED]"),
        0.84,
        sCol,
        TEXT_ALIGN_LEFT,
        458,
        0.58
    );
    const sDesc = stakeUnlocked
        ? locDesc(stakeDef.id, null, [stakeDef.name])
        : !deckUnlocked
          ? ["Unlock this deck first"]
          : ["Win with this deck on the previous Stake to unlock"];
    drawWrappedTextFit(
        118,
        232,
        464,
        38,
        sDesc.join(" "),
        0.64,
        0.46,
        stakeUnlocked ? COL_GRAY : COL_GOLD,
        TEXT_ALIGN_LEFT
    );
    const row2Active = ui.setupRow === 2;
    drawPanel(40, 282, 560, 56, COL_INNER_PANEL, row2Active ? COL_GOLD : COL_DIM);
    drawText(54, 287, "SEEDED RUN", 0.7, row2Active ? COL_GOLD : COL_GRAY, TEXT_ALIGN_LEFT);
    drawFittedText(
        54,
        310,
        ui.seededMode
            ? ui.seedEditing
                ? "Editing: Up/Down changes char"
                : "Enabled - press [X] to edit"
            : "Random (Off) - press [Square] to Enable",
        0.62,
        ui.seededMode ? COL_CHIPS : COL_DIM,
        TEXT_ALIGN_LEFT,
        294,
        0.46
    );
    for (let i = 0; i < 8; i++) {
        const sx = 354 + i * 28;
        const sy = 292;
        const editingThis = ui.seededMode && ui.seedEditing && ui.seedCharPos === i;
        drawRoundedBox(
            sx,
            sy,
            24,
            34,
            editingThis ? COL_HUD_BOX : COL_HUD_WELL,
            editingThis ? COL_GOLD : ui.seededMode ? COL_CHIPS : COL_DIM,
            true
        );
        drawBoxText(
            sx,
            sy,
            24,
            34,
            ui.seededMode ? ui.seedChars[i] : "-",
            0.84,
            ui.seededMode ? COL_WHITE : COL_DIM,
            TEXT_ALIGN_CENTER,
            2
        );
    }
    const row3Active = ui.setupRow === 3;
    const canStart = deckUnlocked && stakeUnlocked;
    drawPanel(
        180,
        348,
        280,
        44,
        canStart ? (row3Active ? COL_GREEN : COL_HUD_BOX) : COL_HUD_WELL,
        canStart ? (row3Active ? COL_GOLD : COL_WHITE) : COL_MULT
    );
    drawBoxText(
        180,
        348,
        280,
        44,
        canStart ? "PLAY" : "LOCKED",
        0.94,
        canStart ? COL_WHITE : COL_MULT,
        TEXT_ALIGN_CENTER,
        10
    );
    drawBottomControlsBar(
        ui.seedEditing
            ? [
                  { btn: "left", label: "Cursor" },
                  { btn: "up", label: "Char" },
                  { btn: "cross", label: "Done" },
                  { btn: "circle", label: "Back" },
              ]
            : [
                  { btn: "l1", label: "Tab" },
                  { btn: "up", label: "Row" },
                  { btn: "left", label: "Cycle" },
                  { btn: "square", label: "Seed" },
                  { btn: "cross", label: canStart ? (ui.setupRow === 3 ? "Play!" : "Select") : "Locked" },
                  { btn: "circle", label: "Back" },
              ]
    );
}
function drawNewRunChallengesTab() {
    const prof = ui.profile;
    const metrics = computeProgressMetrics(prof);
    const unlocked = areChallengesUnlocked(prof);
    if (!unlocked) {
        drawPanel(60, 74, 520, 290, COL_INNER_PANEL, COL_MULT);
        drawBoxText(80, 102, 480, 36, "CHALLENGES LOCKED", 1.0, COL_MULT, TEXT_ALIGN_CENTER, 4);
        drawWrappedTextFit(
            320,
            158,
            460,
            90,
            "Win a run with at least 5 different decks to unlock all 20 Challenges (or toggle 'Unlock All' in the Profile menu).",
            0.76,
            0.52,
            COL_WHITE,
            TEXT_ALIGN_CENTER
        );
        drawRoundedBox(170, 270, 300, 36, COL_HUD_WELL, COL_GOLD, true);
        drawBoxText(
            170,
            270,
            300,
            36,
            "Progress: " + metrics.distinctDeckWins + " / 5 decks",
            0.72,
            COL_GOLD,
            TEXT_ALIGN_CENTER,
            6
        );
        drawBottomControlsBar([
            { btn: "l1", label: "Standard Tab" },
            { btn: "circle", label: "Back" },
        ]);
        return;
    }
    drawPanel(36, 48, 220, 348, COL_INNER_PANEL, COL_DIM);
    const perPage = 10;
    const scroll = Math.max(0, Math.min(CHALLENGE_DEFS.length - perPage, Math.max(0, ui.challengeIdx - 4)));
    for (let i = 0; i < perPage; i++) {
        const idx = scroll + i;
        if (idx >= CHALLENGE_DEFS.length) break;
        const ch = CHALLENGE_DEFS[idx];
        const ry = 54 + i * 33;
        const sel = idx === ui.challengeIdx;
        const won = isChallengeCompleted(prof, ch.id);
        drawRoundedBox(
            42,
            ry,
            208,
            30,
            sel ? COL_HUD_BOX : COL_HUD_WELL,
            sel ? COL_GOLD : won ? COL_GREEN : COL_DIM,
            true
        );
        const prefix = idx + 1 + ". ";
        const cTitle = prefix + locName(ch.id, ch.name);
        drawBoxText(46, ry, 174, 30, cTitle, 0.56, sel ? COL_WHITE : won ? COL_GREEN : COL_GRAY, TEXT_ALIGN_LEFT, 4);
        if (won) drawBoxText(218, ry, 28, 30, "OK", 0.5, COL_GOLD, TEXT_ALIGN_CENTER, 2);
    }
    const ch = CHALLENGE_DEFS[ui.challengeIdx] || CHALLENGE_DEFS[0];
    const chWon = isChallengeCompleted(prof, ch.id);
    drawPanel(264, 48, 340, 348, COL_INNER_PANEL, COL_GOLD);
    drawFittedText(276, 56, "#" + ch.order + "  " + locName(ch.id, ch.name), 0.9, COL_GOLD, TEXT_ALIGN_LEFT, 260, 0.58);
    if (chWon) {
        drawRoundedBox(534, 54, 62, 22, COL_HUD_WELL, COL_GREEN, true);
        drawBoxText(534, 54, 62, 22, "WON", 0.54, COL_GREEN, TEXT_ALIGN_CENTER, 2);
    }
    drawRoundedBox(274, 86, 320, 148, COL_HUD_WELL, COL_DIM, true);
    drawText(282, 90, "RULES", 0.56, COL_CHIPS, TEXT_ALIGN_LEFT);
    const rulesText = [];
    const customRules = (ch.rules && ch.rules.custom) || [];
    const modRules = (ch.rules && ch.rules.modifiers) || [];
    for (let i = 0; i < customRules.length; i++) rulesText.push("- " + locChallengeRuleText(customRules[i], true));
    for (let i = 0; i < modRules.length; i++) rulesText.push("- " + locChallengeRuleText(modRules[i], false));
    if (rulesText.length === 0) rulesText.push("- Special starting Jokers / Deck");
    drawWrappedTextFit(282, 108, 304, 122, rulesText.join("  "), 0.56, 0.42, COL_WHITE, TEXT_ALIGN_LEFT);
    drawRoundedBox(274, 240, 320, 96, COL_HUD_WELL, COL_DIM, true);
    drawText(282, 244, "STARTING LOADOUT", 0.54, COL_PURPLE, TEXT_ALIGN_LEFT);
    const loadout = [];
    if (ch.jokers && ch.jokers.length > 0) {
        const jNames = ch.jokers.map((j) => {
            const def = JOKER_BY_ID[j.id];
            let s = locName(j.id, def ? def.name : j.id);
            if (j.eternal) s += " [Et]";
            if (j.edition === "negative") s += " [Neg]";
            if (j.pinned) s += " [Pin]";
            return s;
        });
        loadout.push("Jokers: " + jNames.join(", "));
    }
    if (ch.vouchers && ch.vouchers.length > 0) {
        loadout.push("Vouchers: " + ch.vouchers.map((v) => locName(v, v)).join(", "));
    }
    if (ch.consumeables && ch.consumeables.length > 0) {
        loadout.push("Consumables: " + ch.consumeables.map((c) => locName(c.id, c.id)).join(", "));
    }
    if (
        ch.restrictions &&
        ((ch.restrictions.banned_cards && ch.restrictions.banned_cards.length) ||
            (ch.restrictions.banned_other && ch.restrictions.banned_other.length))
    ) {
        loadout.push(
            "Banned items: " +
                ((ch.restrictions.banned_cards ? ch.restrictions.banned_cards.length : 0) +
                    (ch.restrictions.banned_other ? ch.restrictions.banned_other.length : 0))
        );
    }
    drawWrappedTextFit(
        282,
        262,
        304,
        70,
        loadout.length > 0 ? loadout.join(" | ") : "Standard Challenge Deck",
        0.54,
        0.42,
        COL_GRAY,
        TEXT_ALIGN_LEFT
    );
    drawPanel(294, 344, 280, 42, COL_GREEN, COL_GOLD);
    drawBoxText(294, 344, 280, 42, "START CHALLENGE", 0.84, COL_WHITE, TEXT_ALIGN_CENTER, 8);
    drawBottomControlsBar([
        { btn: "l1", label: "Standard Tab" },
        { btn: "up", label: "Select Challenge" },
        { btn: "cross", label: "Play!" },
        { btn: "circle", label: "Back" },
    ]);
}
function handleNewRunInput(pad, nav, startNewRunCb) {
    if (pad.justPressed(Pads.L1) || pad.justPressed(Pads.R1)) {
        ui.seedEditing = false;
        ui.newRunTab = ui.newRunTab === 0 ? 1 : 0;
        playSfx("card1");
        return;
    }
    if (ui.newRunTab === 1) {
        const unlocked = areChallengesUnlocked(ui.profile);
        if (unlocked) {
            if (nav.up(pad)) {
                ui.challengeIdx = (ui.challengeIdx - 1 + CHALLENGE_DEFS.length) % CHALLENGE_DEFS.length;
                playSfx("card1");
            } else if (nav.down(pad)) {
                ui.challengeIdx = (ui.challengeIdx + 1) % CHALLENGE_DEFS.length;
                playSfx("card1");
            } else if (pad.justPressed(Pads.CROSS) || pad.justPressed(Pads.START)) {
                const ch = CHALLENGE_DEFS[ui.challengeIdx] || CHALLENGE_DEFS[0];
                startNewRunCb(ch.id);
            }
        }
        if (pad.justPressed(Pads.CIRCLE)) {
            playSfx("cancel");
            ui.screen = UI_TITLE;
        }
        return;
    }
    if (ui.seedEditing) {
        if (nav.left(pad)) {
            ui.seedCharPos = (ui.seedCharPos + 7) % 8;
            playSfx("card1");
        } else if (nav.right(pad)) {
            ui.seedCharPos = (ui.seedCharPos + 1) % 8;
            playSfx("card1");
        } else if (nav.up(pad)) {
            const idx = SEED_ALPHABET.indexOf(ui.seedChars[ui.seedCharPos]);
            ui.seedChars[ui.seedCharPos] = SEED_ALPHABET[(idx + 1) % SEED_ALPHABET.length];
            playSfx("highlight1");
        } else if (nav.down(pad)) {
            const idx = SEED_ALPHABET.indexOf(ui.seedChars[ui.seedCharPos]);
            ui.seedChars[ui.seedCharPos] = SEED_ALPHABET[(idx - 1 + SEED_ALPHABET.length) % SEED_ALPHABET.length];
            playSfx("highlight1");
        } else if (pad.justPressed(Pads.CROSS) || pad.justPressed(Pads.CIRCLE)) {
            ui.seedEditing = false;
            playSfx("button");
        } else if (pad.justPressed(Pads.START)) {
            ui.seedEditing = false;
            tryLaunchStandardRun(startNewRunCb);
        }
        return;
    }
    if (nav.up(pad)) {
        ui.setupRow = (ui.setupRow + 3) % 4;
        playSfx("card1");
    } else if (nav.down(pad)) {
        ui.setupRow = (ui.setupRow + 1) % 4;
        playSfx("card1");
    } else if (nav.left(pad)) {
        if (ui.setupRow === 0) {
            ui.selectedDeckIdx = (ui.selectedDeckIdx - 1 + DECK_DEFS.length) % DECK_DEFS.length;
            clampSelectedStakeToDeck();
            playSfx("card1");
        } else if (ui.setupRow === 1) {
            ui.selectedStakeLevel = ui.selectedStakeLevel > 1 ? ui.selectedStakeLevel - 1 : STAKE_DEFS.length;
            playSfx("chips1");
        } else if (ui.setupRow === 2) {
            ui.seededMode = !ui.seededMode;
            playSfx("button");
        }
    } else if (nav.right(pad)) {
        if (ui.setupRow === 0) {
            ui.selectedDeckIdx = (ui.selectedDeckIdx + 1) % DECK_DEFS.length;
            clampSelectedStakeToDeck();
            playSfx("card1");
        } else if (ui.setupRow === 1) {
            ui.selectedStakeLevel = ui.selectedStakeLevel < STAKE_DEFS.length ? ui.selectedStakeLevel + 1 : 1;
            playSfx("chips1");
        } else if (ui.setupRow === 2) {
            ui.seededMode = !ui.seededMode;
            playSfx("button");
        }
    } else if (pad.justPressed(Pads.SQUARE)) {
        ui.seededMode = !ui.seededMode;
        playSfx("button");
    } else if (pad.justPressed(Pads.START)) {
        tryLaunchStandardRun(startNewRunCb);
    } else if (pad.justPressed(Pads.CROSS)) {
        if (ui.setupRow === 2) {
            if (!ui.seededMode) ui.seededMode = true;
            ui.seedEditing = true;
            ui.seedCharPos = 0;
            playSfx("button");
        } else if (ui.setupRow === 3) {
            tryLaunchStandardRun(startNewRunCb);
        } else {
            ui.setupRow = 3;
            playSfx("button");
        }
    } else if (pad.justPressed(Pads.CIRCLE)) {
        playSfx("cancel");
        ui.screen = UI_TITLE;
    }
}
function clampSelectedStakeToDeck() {
    const deckDef = DECK_DEFS[ui.selectedDeckIdx] || DECK_DEFS[0];
    if (!isStakeUnlockedForDeck(ui.profile, deckDef.id, ui.selectedStakeLevel)) {
        ui.selectedStakeLevel = 1;
    }
}
function tryLaunchStandardRun(startNewRunCb) {
    const deckDef = DECK_DEFS[ui.selectedDeckIdx] || DECK_DEFS[0];
    if (
        !isKeyUnlocked(ui.profile, deckDef.id) ||
        !isStakeUnlockedForDeck(ui.profile, deckDef.id, ui.selectedStakeLevel)
    ) {
        playSfx("cancel");
        showBanner("Deck or Stake is locked!", COL_MULT, 90);
        return;
    }
    startNewRunCb(null);
}
function getOptionRows(isPause) {
    const rows = [
        {
            id: "speed",
            label: "Game Speed",
            val: ui.gameSpeed + "x",
            col: COL_CHIPS,
        },
        {
            id: "hc",
            label: "High Contrast Cards",
            val: ui.highContrast ? "ON" : "OFF",
            col: COL_ORANGE,
        },
        {
            id: "stickers",
            label: "Display Stake Stickers",
            val: ui.showRunStickers ? "ON" : "OFF",
            col: COL_GOLD,
        },
        {
            id: "music",
            label: "Music",
            val: ui.musicEnabled ? "ON" : "OFF",
            col: COL_PURPLE,
        },
        {
            id: "sfx",
            label: "Sound Effects (SFX)",
            val: ui.sfxEnabled ? "ON" : "OFF",
            col: COL_ORANGE,
        },
    ];
    if (isPause) {
        rows.push({ id: "resume", label: "Resume Run", val: "", col: COL_WHITE });
        rows.push({ id: "newrun", label: "New Run", val: "", col: COL_CHIPS });
        rows.push({ id: "quit", label: "Main Menu", val: "", col: COL_MULT });
    } else {
        rows.push({ id: "back", label: "Back to Menu", val: "", col: COL_WHITE });
    }
    return rows;
}
function drawOptionsScreen(isPause) {
    if (isPause) {
        drawRect(0, 0, 640, 448, COL_MODAL_SCRIM);
    } else {
        drawSwirlBackground(0);
    }
    const rows = getOptionRows(isPause);
    const rowH = 31;
    const panelH = 60 + rows.length * rowH;
    const py = Math.round((414 - panelH) / 2);
    drawPanel(96, py, 448, panelH, COL_DARK_PANEL, COL_GOLD);
    drawText(320, py + 10, isPause ? "PAUSE" : "OPTIONS", 0.98, COL_GOLD, TEXT_ALIGN_CENTER);
    for (let i = 0; i < rows.length; i++) {
        const ry = py + 44 + i * rowH;
        const active = ui.optionsCursor === i;
        drawRoundedBox(114, ry, 412, 27, active ? COL_HUD_BOX : COL_INNER_PANEL, active ? COL_GOLD : COL_DIM, true);
        if (rows[i].val) {
            drawBoxText(118, ry, 250, 27, rows[i].label, 0.64, active ? COL_WHITE : COL_GRAY, TEXT_ALIGN_LEFT, 8);
            drawBoxText(368, ry, 152, 27, "< " + rows[i].val + " >", 0.64, rows[i].col, TEXT_ALIGN_RIGHT, 8);
        } else {
            drawBoxText(114, ry, 412, 27, rows[i].label, 0.72, rows[i].col, TEXT_ALIGN_CENTER, 8);
        }
    }
    drawBottomControlsBar([
        { btn: "up", label: "Navigate" },
        { btn: "cross", label: "Change / Select" },
        { btn: "circle", label: "Back" },
    ]);
}
function toggleOptionRow(rowId, _isPause, startNewRunCb) {
    switch (rowId) {
        case "speed":
            ui.gameSpeed = ui.gameSpeed === 1 ? 2 : ui.gameSpeed === 2 ? 4 : 1;
            syncSettingsAndSave();
            playSfx("button");
            break;
        case "hc":
            ui.highContrast = !ui.highContrast;
            syncSettingsAndSave();
            playSfx("button");
            break;
        case "stickers":
            ui.showRunStickers = !ui.showRunStickers;
            syncSettingsAndSave();
            playSfx("button");
            break;
        case "music":
            ui.musicEnabled = !ui.musicEnabled;
            if (!ui.musicEnabled) {
                stopMusic();
            } else {
                const isBoss = !!(
                    ui.run &&
                    ui.run.activeBlind &&
                    ui.run.activeBlind.proto &&
                    ui.run.activeBlind.proto.isBoss
                );
                playMusic(isBoss ? "music4.wav" : "music1.wav");
            }
            syncSettingsAndSave();
            playSfx("button");
            break;
        case "sfx":
            ui.sfxEnabled = !ui.sfxEnabled;
            syncSettingsAndSave();
            if (ui.sfxEnabled) playSfx("button");
            break;
        case "resume":
            playSfx("button");
            ui.screen = UI_IN_RUN;
            break;
        case "newrun":
            playSfx("button");
            if (startNewRunCb) startNewRunCb(ui.run ? ui.run.challengeId : null);
            break;
        case "quit":
            playSfx("cancel");
            ui.run = null;
            ui.scoringAnim = null;
            ui.discardAnim = null;
            ui.screen = UI_TITLE;
            playMusic("music1.wav");
            break;
        case "back":
            playSfx("button");
            ui.screen = UI_TITLE;
            break;
        default:
            assertNever(rowId);
    }
}
function handleOptionsInput(pad, nav, isPause, startNewRunCb) {
    const rows = getOptionRows(isPause);
    if (ui.optionsCursor >= rows.length) ui.optionsCursor = 0;
    if (nav.up(pad)) {
        ui.optionsCursor = (ui.optionsCursor - 1 + rows.length) % rows.length;
        playSfx("card1");
    } else if (nav.down(pad)) {
        ui.optionsCursor = (ui.optionsCursor + 1) % rows.length;
        playSfx("card1");
    } else if (nav.left(pad) || nav.right(pad)) {
        const cur = rows[ui.optionsCursor];
        if (cur && cur.val) toggleOptionRow(cur.id, isPause, startNewRunCb);
    } else if (pad.justPressed(Pads.CROSS)) {
        toggleOptionRow(rows[ui.optionsCursor].id, isPause, startNewRunCb);
    } else if (pad.justPressed(Pads.CIRCLE) || (isPause && pad.justPressed(Pads.START))) {
        playSfx("button");
        ui.screen = isPause ? UI_IN_RUN : UI_TITLE;
    }
}
const COLLECTION_TABS = [
    { kind: "Joker", label: "Jokers", short: "Jkr", arr: JOKER_DEFS, cols: 6, rows: 3, cellW: 46, cellH: 62 },
    { kind: "Tarot", label: "Tarots", short: "Tar", arr: TAROT_DEFS, cols: 6, rows: 3, cellW: 46, cellH: 62 },
    { kind: "Planet", label: "Planets", short: "Pln", arr: PLANET_DEFS, cols: 6, rows: 2, cellW: 46, cellH: 62 },
    { kind: "Spectral", label: "Spectrals", short: "Spc", arr: SPECTRAL_DEFS, cols: 6, rows: 3, cellW: 46, cellH: 62 },
    { kind: "Voucher", label: "Vouchers", short: "Vch", arr: VOUCHER_DEFS, cols: 6, rows: 3, cellW: 46, cellH: 62 },
    { kind: "Booster", label: "Boosters", short: "Pck", arr: BOOSTER_DEFS, cols: 6, rows: 3, cellW: 46, cellH: 62 },
    { kind: "Tag", label: "Tags", short: "Tag", arr: TAG_DEFS, cols: 6, rows: 4, cellW: 46, cellH: 46 },
    { kind: "Blind", label: "Blinds", short: "Bln", arr: BLIND_DEFS, cols: 6, rows: 3, cellW: 46, cellH: 52 },
    { kind: "Deck", label: "Decks", short: "Dck", arr: DECK_DEFS, cols: 5, rows: 3, cellW: 54, cellH: 72 },
    { kind: "Stake", label: "Stakes", short: "Stk", arr: STAKE_DEFS, cols: 4, rows: 2, cellW: 60, cellH: 60 },
];
function getItemCollectionState(kind, item, prof) {
    const unlocked = kind === "Joker" || kind === "Voucher" || kind === "Deck" ? isKeyUnlocked(prof, item.id) : true;
    let discovered = true;
    if (!unlocked) {
        discovered = false;
    } else if (
        kind === "Joker" ||
        kind === "Tarot" ||
        kind === "Planet" ||
        kind === "Spectral" ||
        kind === "Voucher" ||
        kind === "Blind"
    ) {
        discovered = isKeyDiscovered(prof, item.id);
    }
    return { unlocked, discovered };
}
function drawCollectionItemSprite(kind, item, prof, ix, iy, isDetail) {
    switch (kind) {
        case "Joker":
            drawJokerSprite(
                item,
                isDetail ? ix - 28 : ix + 5,
                isDetail ? iy : iy + 4,
                isDetail ? 56 : 36,
                isDetail ? 82 : 54,
                { stakeSticker: getJokerMaxStake(prof, item.id) }
            );
            break;
        case "Tarot":
        case "Planet":
        case "Spectral":
            drawConsumableSprite(
                item,
                isDetail ? ix - 28 : ix + 5,
                isDetail ? iy : iy + 4,
                isDetail ? 56 : 36,
                isDetail ? 78 : 52
            );
            break;
        case "Voucher":
            drawVoucherSprite(
((item)),
                isDetail ? ix - 28 : ix + 4,
                isDetail ? iy : iy + 4,
                isDetail ? 56 : 38,
                isDetail ? 78 : 52
            );
            break;
        case "Booster":
            drawBoosterSprite(
                item,
                isDetail ? ix - 28 : ix + 4,
                isDetail ? iy : iy + 4,
                isDetail ? 56 : 38,
                isDetail ? 78 : 52
            );
            break;
        case "Tag":
            drawTagSprite(
((item)),
                isDetail ? ix - 24 : ix + 6,
                isDetail ? 96 : iy + 6,
                isDetail ? 48 : 34
            );
            break;
        case "Blind":
            drawBlindSprite(
((item)),
                isDetail ? ix - 26 : ix + 3,
                isDetail ? 94 : iy + 6,
                isDetail ? 52 : 40
            );
            break;
        case "Deck": {
            const dx = isDetail ? ix - 28 : ix + 2;
            const dy = isDetail ? 84 : iy + 2;
            const dw = isDetail ? 56 : 50;
            const dh = isDetail ? 76 : 68;
            drawDeckBackSprite(item.id, dx, dy, dw, dh);
            const dStake = getDeckMaxStake(prof, item.id);
            if (dStake > 0) drawStakeStickerSprite(dStake, dx, dy, dw, dh);
            break;
        }
        case "Stake":
            drawStakeChipSprite(
                item.level || 1,
                isDetail ? ix - 24 : ix + 10,
                isDetail ? 96 : iy + 10,
                isDetail ? 48 : 40
            );
            break;
        default:
            assertNever(kind);
    }
}
function drawCollectionScreen() {
    drawSwirlBackground(1);
    const tab = COLLECTION_TABS[ui.colTab] || COLLECTION_TABS[0];
    const list = tab.arr;
    const prof = ui.profile;
    const metrics = computeProgressMetrics(prof);
    drawPanel(18, 10, 604, 52, COL_DARK_PANEL, COL_GOLD);
    drawText(28, 13, "COLLECTION", 0.8, COL_GOLD, TEXT_ALIGN_LEFT);
    drawText(
        158,
        15,
        "C+ " + metrics.deckStickers + "/120  C++ " + metrics.jokerStickers + "/1200",
        0.56,
        COL_CHIPS,
        TEXT_ALIGN_LEFT
    );
    drawFittedText(
        610,
        14,
        "[L1] < " + tab.label + " (" + list.length + ") > [R1]",
        0.66,
        COL_WHITE,
        TEXT_ALIGN_RIGHT,
        252,
        0.48
    );
    let tx = 30;
    for (let t = 0; t < COLLECTION_TABS.length; t++) {
        const active = t === ui.colTab;
        const lbl = COLLECTION_TABS[t].short;
        drawRoundedBox(tx, 37, 56, 20, active ? COL_GOLD : COL_INNER_PANEL, active ? COL_WHITE : COL_DIM, true);
        drawBoxText(tx, 37, 56, 20, lbl, 0.56, active ? COL_BLACK : COL_GRAY, TEXT_ALIGN_CENTER, 2);
        tx += 58;
    }
    drawPanel(18, 68, 344, 336, COL_DARK_PANEL, COL_DIM);
    const perPage = tab.cols * tab.rows;
    const curRow = Math.floor(ui.colCursor / tab.cols);
    const maxRow = Math.floor(Math.max(0, list.length - 1) / tab.cols);
    if (curRow < ui.colScroll) ui.colScroll = curRow;
    if (curRow >= ui.colScroll + tab.rows) ui.colScroll = curRow - tab.rows + 1;
    const startIdx = ui.colScroll * tab.cols;
    const gridW = tab.cols * (tab.cellW + 4);
    const gridStartX = Math.round(18 + (344 - gridW) / 2);
    const gridStartY = 82;
    for (let i = 0; i < perPage; i++) {
        const idx = startIdx + i;
        if (idx >= list.length) break;
        const item = list[idx];
        const c = i % tab.cols;
        const r = Math.floor(i / tab.cols);
        const ix = gridStartX + c * (tab.cellW + 4);
        const iy = gridStartY + r * (tab.cellH + 8);
        const selected = idx === ui.colCursor;
        const st = getItemCollectionState(tab.kind, item, prof);
        if (selected) {
            drawRoundedBox(ix - 3, iy - 3, tab.cellW + 6, tab.cellH + 6, COL_HUD_BOX, COL_GOLD, true);
        }
        if (!st.unlocked) {
            drawRoundedBox(ix + 4, iy + 4, tab.cellW - 8, tab.cellH - 8, COL_HUD_WELL, COL_MULT, true);
            drawBoxText(ix + 4, iy + 4, tab.cellW - 8, tab.cellH - 8, "LCK", 0.52, COL_MULT, TEXT_ALIGN_CENTER, 2);
        } else if (!st.discovered) {
            drawRoundedBox(ix + 4, iy + 4, tab.cellW - 8, tab.cellH - 8, COL_HUD_BOX, COL_DIM, true);
            drawBoxText(ix + 4, iy + 4, tab.cellW - 8, tab.cellH - 8, "?", 0.84, COL_GRAY, TEXT_ALIGN_CENTER, 2);
        } else {
            drawCollectionItemSprite(tab.kind, item, prof, ix, iy, false);
        }
    }
    if (maxRow >= tab.rows) {
        drawText(190, 384, ui.colCursor + 1 + " / " + list.length, 0.68, COL_GRAY, TEXT_ALIGN_CENTER);
    }
    drawPanel(370, 68, 252, 336, COL_DARK_PANEL, COL_GOLD);
    const sel = list[ui.colCursor];
    if (sel) {
        const cx = 496;
        const st = getItemCollectionState(tab.kind, sel, prof);
        if (!st.unlocked) {
            drawRoundedBox(cx - 28, 86, 56, 78, COL_HUD_WELL, COL_MULT, true);
            drawBoxText(cx - 28, 86, 56, 78, "LOCK", 0.72, COL_MULT, TEXT_ALIGN_CENTER, 4);
            drawFittedText(cx, 175, "LOCKED", 0.86, COL_MULT, TEXT_ALIGN_CENTER, 232, 0.54);
            drawRoundedBox(382, 228, 228, 162, COL_INNER_PANEL, COL_MULT, true);
            const uLines = locUnlockText(sel.id);
            drawWrappedTextFit(496, 238, 208, 142, uLines.join(" "), 0.68, 0.46, COL_GOLD, TEXT_ALIGN_CENTER);
        } else if (!st.discovered) {
            drawRoundedBox(cx - 28, 86, 56, 78, COL_HUD_BOX, COL_DIM, true);
            drawBoxText(cx - 28, 86, 56, 78, "?", 1.15, COL_GRAY, TEXT_ALIGN_CENTER, 4);
            drawFittedText(cx, 175, "???", 0.86, COL_GRAY, TEXT_ALIGN_CENTER, 232, 0.54);
            drawRoundedBox(382, 228, 228, 162, COL_INNER_PANEL, COL_DIM, true);
            drawWrappedTextFit(
                496,
                238,
                208,
                142,
                "Unlocked! Find during an unseeded run to discover.",
                0.66,
                0.46,
                COL_GRAY,
                TEXT_ALIGN_CENTER
            );
        } else {
            drawCollectionItemSprite(tab.kind, sel, prof, cx, 86, true);
            drawFittedText(cx, 175, locName(sel.id, sel.name), 0.86, COL_GOLD, TEXT_ALIGN_CENTER, 232, 0.54);
            let badge = "";
            let bCol = COL_GRAY;
            if (tab.kind === "Joker") {
                const jSt = getJokerMaxStake(prof, sel.id);
                const rarity = sel.rarity || 1;
                badge = locRarityName(rarity) + "  |  $" + (sel.cost || 0) + (jSt > 0 ? "  |  " + jSt + "/8" : "");
                bCol = RARITY_COLORS[rarity - 1] || COL_CHIPS;
            } else if (tab.kind === "Deck") {
                const dSt = getDeckMaxStake(prof, sel.id);
                badge = "Best Stake: " + dSt + " / 8";
                bCol = dSt > 0 ? STAKE_COLORS[dSt - 1] || COL_GOLD : COL_GRAY;
            } else if (sel.cost) {
                badge = "Cost: $" + sel.cost;
                bCol = COL_GOLD;
            } else if (tab.kind === "Blind") {
                badge = (sel.isBoss ? "Boss  |  " : "") + (sel.mult || 1) + "x  |  $" + (sel.dollars || 0);
                bCol = COL_MULT;
            } else if (tab.kind === "Stake") {
                const lvl = sel.level || 1;
                badge = "Level " + lvl;
                bCol = STAKE_COLORS[lvl - 1] || COL_WHITE;
            }
            if (badge) {
                drawFittedText(cx, 202, badge, 0.68, bCol, TEXT_ALIGN_CENTER, 232, 0.48);
            }
            drawRoundedBox(382, 228, 228, 162, COL_INNER_PANEL, COL_DIM, true);
            const descLines = locDesc(sel.id, null, [sel.name]);
            drawWrappedTextFit(496, 236, 208, 146, descLines.join(" "), 0.68, 0.46, COL_WHITE, TEXT_ALIGN_CENTER);
        }
    }
    drawBottomControlsBar([
        { btn: "l1", label: "Tab" },
        { btn: "left", label: "Move" },
        { btn: "circle", label: "Back" },
    ]);
}
function handleCollectionInput(pad, nav) {
    const tab = COLLECTION_TABS[ui.colTab] || COLLECTION_TABS[0];
    const len = tab.arr.length;
    if (pad.justPressed(Pads.L1)) {
        ui.colTab = (ui.colTab - 1 + COLLECTION_TABS.length) % COLLECTION_TABS.length;
        ui.colCursor = 0;
        ui.colScroll = 0;
        playSfx("card1");
    } else if (pad.justPressed(Pads.R1)) {
        ui.colTab = (ui.colTab + 1) % COLLECTION_TABS.length;
        ui.colCursor = 0;
        ui.colScroll = 0;
        playSfx("card1");
    } else if (nav.left(pad)) {
        ui.colCursor = (ui.colCursor - 1 + len) % len;
        playSfx("card1");
    } else if (nav.right(pad)) {
        ui.colCursor = (ui.colCursor + 1) % len;
        playSfx("card1");
    } else if (nav.up(pad)) {
        ui.colCursor = ui.colCursor - tab.cols;
        if (ui.colCursor < 0) ui.colCursor = Math.max(0, len - 1);
        playSfx("card1");
    } else if (nav.down(pad)) {
        ui.colCursor = ui.colCursor + tab.cols;
        if (ui.colCursor >= len) ui.colCursor = 0;
        playSfx("card1");
    } else if (pad.justPressed(Pads.CIRCLE) || pad.justPressed(Pads.CROSS)) {
        playSfx("cancel");
        ui.screen = UI_TITLE;
    }
}

// ---- src/ui/screens.js ----
function getStageBlindProto(run, stage) {
    const id = stage === "Small" ? "bl_small" : stage === "Big" ? "bl_big" : run.bossChoice;
    return BLIND_BY_ID[id] || BLIND_BY_ID["bl_small"];
}
function selectedHandIndices(run) {
    const out = [];
    if (!run || !run.hand) return out;
    for (let i = 0; i < run.hand.length; i++) {
        if (run.hand[i].selected) out.push(i);
    }
    return out;
}
function clampCursors(run) {
    if (!run) return;
    if (ui.handCursor >= run.hand.length) ui.handCursor = Math.max(0, run.hand.length - 1);
    if (ui.jokerCursor >= run.jokers.length) ui.jokerCursor = Math.max(0, run.jokers.length - 1);
    if (ui.consCursor >= run.consumables.length) ui.consCursor = Math.max(0, run.consumables.length - 1);
    if (run.shop) {
        if (ui.shopCardCursor >= run.shop.jokers.length) ui.shopCardCursor = Math.max(0, run.shop.jokers.length - 1);
        if (ui.shopVoucherCursor >= run.shop.vouchers.length)
            ui.shopVoucherCursor = Math.max(0, run.shop.vouchers.length - 1);
        if (ui.shopPackCursor >= run.shop.packs.length) ui.shopPackCursor = Math.max(0, run.shop.packs.length - 1);
    }
    if (run.pack) {
        if (ui.packCursor >= run.pack.items.length) ui.packCursor = Math.max(0, run.pack.items.length - 1);
    }
}
function getFullDeckCount(run) {
    if (!run) return 0;
    return run.deck.length + run.hand.length + run.discardPile.length;
}
const RANKS_DESC = [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];
const RANK_SHORT_BY_ID = {
    14: "A",
    13: "K",
    12: "Q",
    11: "J",
    10: "10",
    9: "9",
    8: "8",
    7: "7",
    6: "6",
    5: "5",
    4: "4",
    3: "3",
    2: "2",
};
function suitDarkTextColor(suit) {
    if (ui.highContrast) {
        switch (suit) {
            case "Hearts":
                return COL_HC_HEARTS;
            case "Diamonds":
                return COL_HC_DIAMONDS_DK;
            case "Clubs":
                return COL_HC_CLUBS_DK;
            case "Spades":
                return COL_HC_SPADES;
            default:
                return assertNever(suit);
        }
    }
    switch (suit) {
        case "Hearts":
            return COL_SUIT_HEARTS;
        case "Diamonds":
            return COL_SUIT_DIAMONDS_DK;
        case "Clubs":
            return COL_SUIT_CLUBS;
        case "Spades":
            return COL_SUIT_SPADES;
        default:
            return assertNever(suit);
    }
}
function suitPanelTextColor(suit) {
    if (ui.highContrast) {
        switch (suit) {
            case "Hearts":
                return COL_HC_HEARTS;
            case "Diamonds":
                return COL_HC_DIAMONDS;
            case "Clubs":
                return COL_HC_CLUBS;
            case "Spades":
                return COL_HC_SPADES_LT;
            default:
                return assertNever(suit);
        }
    }
    switch (suit) {
        case "Hearts":
            return COL_SUIT_HEARTS;
        case "Diamonds":
            return COL_SUIT_DIAMONDS;
        case "Clubs":
            return COL_SUIT_CLUBS_LT;
        case "Spades":
            return COL_SUIT_SPADES_LT;
        default:
            return assertNever(suit);
    }
}
function suitShortName(suit) {
    switch (suit) {
        case "Spades":
            return "Spd";
        case "Hearts":
            return "Hrt";
        case "Clubs":
            return "Clb";
        case "Diamonds":
            return "Dia";
        default:
            return assertNever(suit);
    }
}
function suitFullName(suit) {
    return suit;
}
function computeDeckStats(run, remainingOnly) {
    const emptyCounts = () => ({ Spades: 0, Hearts: 0, Clubs: 0, Diamonds: 0 });
    const makeSuitRank = () => ({
        Spades: Object.create(null),
        Hearts: Object.create(null),
        Clubs: Object.create(null),
        Diamonds: Object.create(null),
    });
    const base = {
        suitCounts: emptyCounts(),
        rankCounts: (Object.create(null)),
        suitRankCounts: makeSuitRank(),
        stones: 0,
        aces: 0,
        faceCards: 0,
        numberedCards: 0,
    };
    const eff = {
        suitCounts: emptyCounts(),
        rankCounts: (Object.create(null)),
        stones: 0,
        aces: 0,
        faceCards: 0,
        numberedCards: 0,
    };
    if (!run) {
        return { remainingCount: 0, totalCount: 0, hasFaceDown: false, base, eff, effectiveDiffers: false };
    }
    const totalCount = getFullDeckCount(run);
    const hasPareidolia = !!findJoker(run.jokers, "j_pareidolia");
    const hasSmeared = !!findJoker(run.jokers, "j_smeared");
    let hasFaceDown = false;
    let remainingCount = run.deck.length;
    const list = [];
    for (let i = 0; i < run.deck.length; i++) list.push(run.deck[i]);
    for (let i = 0; i < run.hand.length; i++) {
        if (run.hand[i].faceDown) {
            hasFaceDown = true;
            if (remainingOnly) remainingCount++;
            else list.push(run.hand[i]);
        } else if (!remainingOnly) {
            list.push(run.hand[i]);
        }
    }
    if (!remainingOnly) {
        for (let i = 0; i < run.discardPile.length; i++) list.push(run.discardPile[i]);
    }
    for (let i = 0; i < list.length; i++) {
        const c = list[i];
        const isStone = c.enhancement === "m_stone";
        if (isStone) {
            base.stones += 1;
            if (!c.debuff) eff.stones += 1;
            continue;
        }
        base.suitCounts[c.suit] = (base.suitCounts[c.suit] || 0) + 1;
        base.rankCounts[c.rank] = (base.rankCounts[c.rank] || 0) + 1;
        base.suitRankCounts[c.suit][c.rank] = (base.suitRankCounts[c.suit][c.rank] || 0) + 1;
        if (c.rank === 14) base.aces += 1;
        else if (c.isFace) base.faceCards += 1;
        else base.numberedCards += 1;
        if (!c.debuff) {
            eff.rankCounts[c.rank] = (eff.rankCounts[c.rank] || 0) + 1;
            if (c.enhancement === "m_wild") {
                eff.suitCounts.Spades += 1;
                eff.suitCounts.Hearts += 1;
                eff.suitCounts.Clubs += 1;
                eff.suitCounts.Diamonds += 1;
            } else if (hasSmeared) {
                if (c.suit === "Spades" || c.suit === "Clubs") {
                    eff.suitCounts.Spades += 1;
                    eff.suitCounts.Clubs += 1;
                } else {
                    eff.suitCounts.Hearts += 1;
                    eff.suitCounts.Diamonds += 1;
                }
            } else {
                eff.suitCounts[c.suit] = (eff.suitCounts[c.suit] || 0) + 1;
            }
            if (c.rank === 14) {
                eff.aces += 1;
            } else if (c.isFace || hasPareidolia) {
                eff.faceCards += 1;
            } else {
                eff.numberedCards += 1;
            }
        }
    }
    const effectiveDiffers =
        base.aces !== eff.aces ||
        base.faceCards !== eff.faceCards ||
        base.numberedCards !== eff.numberedCards ||
        base.stones !== eff.stones ||
        base.suitCounts.Spades !== eff.suitCounts.Spades ||
        base.suitCounts.Hearts !== eff.suitCounts.Hearts ||
        base.suitCounts.Clubs !== eff.suitCounts.Clubs ||
        base.suitCounts.Diamonds !== eff.suitCounts.Diamonds;
    return {
        remainingCount,
        totalCount,
        hasFaceDown,
        base,
        eff,
        effectiveDiffers,
    };
}
function openDeckViewModal() {
    ui.deckViewTab = 0;
    ui.prevScreen = UI_IN_RUN;
    ui.screen = UI_DECK_VIEW;
    playSfx("button");
}
function drawLeftHud(run) {
    const anim = ui.scoringAnim;
    drawPanel(8, 8, 152, 398, COL_HUD_BG, COL_HUD_BORDER);
    const active = run.activeBlind;
    const proto = active ? active.proto : getStageBlindProto(run, (run.blindOnDeck));
    let hdrCol = COL_CHIPS;
    if (proto.id === "bl_big") hdrCol = COL_BIG_BLIND;
    else if (proto.isBoss) hdrCol = COL_BOSS_BLIND;
    drawRoundedBox(14, 13, 140, 24, hdrCol, COL_WHITE, true);
    drawBoxText(14, 13, 140, 24, locName(proto.id, proto.name), 0.7, COL_WHITE, TEXT_ALIGN_CENTER, 6);
    drawRoundedBox(14, 41, 140, 48, COL_HUD_WELL, COL_DIM, true);
    drawBlindSprite(proto, 18, 46, 38);
    const targetScore = active ? active.chips : run.blindRequirement(proto, run.blindAnte);
    drawBoxText(58, 43, 94, 16, "Score at least", 0.54, COL_GRAY, TEXT_ALIGN_CENTER, 2);
    drawBoxText(58, 59, 94, 26, formatNumber(targetScore), 0.84, COL_GOLD, TEXT_ALIGN_CENTER, 2);
    const dispScore = anim ? anim.roundScore : run.chips;
    drawRoundedBox(14, 93, 140, 38, COL_HUD_BOX, COL_DIM, true);
    drawBoxText(18, 94, 132, 15, "Round score", 0.54, COL_GRAY, TEXT_ALIGN_LEFT, 2);
    drawBoxText(18, 108, 132, 22, formatNumber(dispScore), 0.86, COL_WHITE, TEXT_ALIGN_CENTER, 2);
    let handLabel = "-";
    let levelLbl = "";
    let dChips = 0;
    let dMult = 0;
    if (anim) {
        handLabel = locName(anim.handType, anim.handType);
        levelLbl = "Lv." + anim.level;
        dChips = Math.round(anim.curChips);
        dMult = Number(anim.curMult.toFixed(1));
    } else if (run.state === "PLAYING") {
        const prev = run.previewSelectedHand();
        if (prev) {
            handLabel = locName(prev.handType, prev.handType);
            levelLbl = "Lv." + prev.level;
            dChips = prev.chips;
            dMult = prev.mult;
        }
    }
    drawRoundedBox(14, 135, 140, 68, COL_HUD_WELL, COL_DIM, true);
    drawBoxText(16, 137, 136, 18, handLabel, 0.7, COL_WHITE, TEXT_ALIGN_CENTER, 4);
    if (levelLbl) {
        drawBoxText(16, 154, 136, 15, levelLbl, 0.56, COL_GOLD, TEXT_ALIGN_CENTER, 4);
    }
    drawRoundedBox(19, 171, 58, 26, COL_CHIPS, COL_WHITE, true);
    drawBoxText(19, 171, 58, 26, formatNumber(dChips), 0.78, COL_WHITE, TEXT_ALIGN_CENTER, 3);
    drawBoxText(77, 171, 14, 26, "X", 0.72, COL_MULT, TEXT_ALIGN_CENTER, 1);
    drawRoundedBox(91, 171, 58, 26, COL_MULT, COL_WHITE, true);
    drawBoxText(91, 171, 58, 26, String(dMult), 0.78, COL_WHITE, TEXT_ALIGN_CENTER, 3);
    drawRoundedBox(14, 207, 68, 42, COL_HUD_BOX, COL_DIM, true);
    drawBoxText(14, 208, 68, 16, "Hands", 0.56, COL_GRAY, TEXT_ALIGN_CENTER, 3);
    drawBoxText(14, 223, 68, 24, String(run.handsLeft), 0.92, COL_CHIPS, TEXT_ALIGN_CENTER, 3);
    drawRoundedBox(86, 207, 68, 42, COL_HUD_BOX, COL_DIM, true);
    drawBoxText(86, 208, 68, 16, "Discards", 0.56, COL_GRAY, TEXT_ALIGN_CENTER, 3);
    drawBoxText(86, 223, 68, 24, String(run.discardsLeft), 0.92, COL_MULT, TEXT_ALIGN_CENTER, 3);
    drawRoundedBox(14, 253, 140, 30, COL_HUD_BOX, COL_DIM, true);
    drawBoxText(14, 253, 140, 30, "$" + run.dollars, 0.94, COL_GOLD, TEXT_ALIGN_CENTER, 6);
    drawRoundedBox(14, 287, 68, 40, COL_HUD_BOX, COL_DIM, true);
    drawBoxText(14, 288, 68, 15, "Ante", 0.56, COL_GRAY, TEXT_ALIGN_CENTER, 3);
    drawBoxText(14, 302, 68, 23, run.ante + "/8", 0.8, COL_ORANGE, TEXT_ALIGN_CENTER, 3);
    drawRoundedBox(86, 287, 68, 40, COL_HUD_BOX, COL_DIM, true);
    drawBoxText(86, 288, 68, 15, "Round", 0.56, COL_GRAY, TEXT_ALIGN_CENTER, 3);
    drawBoxText(86, 302, 68, 23, String(run.round), 0.8, COL_ORANGE, TEXT_ALIGN_CENTER, 3);
    drawRoundedBox(14, 331, 140, 69, COL_HUD_WELL, COL_DIM, true);
    drawDeckBackSprite(run.deckKey, 19, 338, 38, 52);
    drawStakeChipSprite(run.stakeLevel, 42, 374, 18);
    const deckLabel = run.challengeId
        ? locName(run.challengeId, run.challengeDef ? run.challengeDef.name : run.challengeId)
        : locName(run.deckKey, run.deckDef ? run.deckDef.name : run.deckKey);
    drawBoxText(61, 334, 90, 18, deckLabel, 0.56, COL_GOLD, TEXT_ALIGN_LEFT, 2);
    drawBoxText(61, 353, 90, 20, run.deck.length + "/" + getFullDeckCount(run), 0.74, COL_WHITE, TEXT_ALIGN_LEFT, 2);
    if (run.tags.length > 0) {
        const tagMax = Math.min(4, run.tags.length);
        for (let t = 0; t < tagMax; t++) {
            const td = TAG_BY_ID[run.tags[run.tags.length - 1 - t].id];
            if (td) drawTagSprite(td, 63 + t * 20, 376, 18);
        }
    } else {
        drawBoxText(61, 375, 90, 19, "[R2] Deck", 0.5, COL_GRAY, TEXT_ALIGN_LEFT, 2);
    }
}
function drawTopTrays(run, activeZone = -1) {
    const jTrayActive = activeZone === 1;
    drawPanel(168, 8, 268, 96, COL_FELT_TRAY, jTrayActive ? COL_GOLD : COL_DIM);
    drawBoxText(
        174,
        10,
        256,
        18,
        "Jokers " + run.jokers.length + "/" + run.jokerSlots,
        0.62,
        jTrayActive ? COL_GOLD : COL_GRAY,
        TEXT_ALIGN_LEFT,
        2
    );
    const jCount = run.jokers.length;
    const jW = 42;
    const jH = 60;
    const jSpacing = jCount <= 5 ? 48 : Math.max(14, Math.floor((252 - jW) / Math.max(1, jCount - 1)));
    const showStickers = !!(ui.showRunStickers && ui.profile && !run.challengeId);
    for (let i = 0; i < jCount; i++) {
        const j = run.jokers[i];
        const jx = 176 + i * jSpacing;
        const jy = 33;
        const focused = jTrayActive && ui.jokerCursor === i;
        if (focused) {
            drawRoundedBox(jx - 3, jy - 3, jW + 6, jH + 6, COL_HUD_BOX, ui.reorderMode ? COL_CHIPS : COL_GOLD, true);
        }
        drawJokerSprite(j, jx, jy, jW, jH, {
            stakeSticker: showStickers ? getJokerMaxStake(ui.profile, j.id) : 0,
            deckKey: run.deckKey,
        });
    }
    const cTrayActive = activeZone === 2;
    drawPanel(444, 8, 188, 96, COL_FELT_TRAY, cTrayActive ? COL_GOLD : COL_DIM);
    drawBoxText(
        450,
        10,
        176,
        18,
        "Consumables " + run.consumables.length + "/" + run.consumableSlots,
        0.62,
        cTrayActive ? COL_GOLD : COL_GRAY,
        TEXT_ALIGN_LEFT,
        2
    );
    const cCount = run.consumables.length;
    const cW = 40;
    const cH = 56;
    const cSpacing = cCount <= 3 ? 52 : Math.max(16, Math.floor((170 - cW) / Math.max(1, cCount - 1)));
    for (let i = 0; i < cCount; i++) {
        const c = run.consumables[i];
        const cx = 454 + i * cSpacing;
        const cy = 35;
        const focused = cTrayActive && ui.consCursor === i;
        if (focused) {
            drawRoundedBox(cx - 3, cy - 3, cW + 6, cH + 6, COL_HUD_BOX, COL_GOLD, true);
        }
        drawConsumableSprite(c, cx, cy, cW, cH);
    }
}
function drawBlindSelectScreen(run) {
    drawSwirlBackground(1);
    drawLeftHud(run);
    drawTopTrays(run, -1);
    drawPanel(168, 110, 464, 296, COL_DARK_PANEL, COL_DIM);
    drawText(400, 116, "SELECT YOUR BLIND", 0.86, COL_GOLD, TEXT_ALIGN_CENTER);
    const stages = ["Small", "Big", "Boss"];
    for (let i = 0; i < 3; i++) {
        const st = stages[i];
        const proto = getStageBlindProto(run, st);
        const isCurrent = run.blindOnDeck === st;
        const defeated = (st === "Small" && run.smallDefeated) || (st === "Big" && run.bigDefeated);
        const skipped = (st === "Small" && run.smallSkipped) || (st === "Big" && run.bigSkipped);
        const bx = 176 + i * 150;
        const by = 144;
        const bw = 144;
        const bh = 252;
        const border = isCurrent ? COL_GOLD : COL_DIM;
        const fill = isCurrent ? COL_HUD_BOX : COL_INNER_PANEL;
        drawPanel(bx, by, bw, bh, fill, border);
        const pillCol = i === 0 ? COL_CHIPS : i === 1 ? COL_BIG_BLIND : COL_BOSS_BLIND;
        drawRoundedBox(bx + 8, by + 8, bw - 16, 22, pillCol, isCurrent ? COL_WHITE : COL_DIM, true);
        drawBoxText(bx + 8, by + 8, bw - 16, 22, locName(proto.id, proto.name), 0.66, COL_WHITE, TEXT_ALIGN_CENTER, 4);
        drawBlindSprite(proto, bx + bw / 2 - 20, by + 35, 40);
        const req = run.blindRequirement(proto, run.blindAnte);
        drawBoxText(bx + 8, by + 77, bw - 16, 15, "Score", 0.54, COL_GRAY, TEXT_ALIGN_CENTER, 2);
        drawBoxText(bx + 8, by + 91, bw - 16, 20, formatNumber(req), 0.8, COL_MULT, TEXT_ALIGN_CENTER, 2);
        const rew = run.blindReward(proto);
        drawBoxText(bx + 8, by + 113, bw - 16, 18, "Reward: $" + rew, 0.62, COL_GOLD, TEXT_ALIGN_CENTER, 2);
        if (defeated) {
            drawRoundedBox(bx + 16, by + 174, bw - 32, 26, COL_GREEN, COL_WHITE, true);
            drawBoxText(bx + 16, by + 174, bw - 32, 26, "DEFEATED", 0.64, COL_WHITE, TEXT_ALIGN_CENTER, 4);
        } else if (skipped) {
            drawRoundedBox(bx + 16, by + 174, bw - 32, 26, COL_HUD_WELL, COL_GRAY, true);
            drawBoxText(bx + 16, by + 174, bw - 32, 26, "SKIPPED", 0.64, COL_GRAY, TEXT_ALIGN_CENTER, 4);
        } else if (i < 2) {
            const tagKey = i === 0 ? run.blindTagSmall : run.blindTagBig;
            const td = TAG_BY_ID[tagKey];
            drawRoundedBox(bx + 8, by + 135, bw - 16, 109, COL_HUD_WELL, isCurrent ? COL_CHIPS : COL_DIM, true);
            if (td) {
                drawTagSprite(td, bx + bw / 2 - 13, by + 140, 26);
                drawBoxText(
                    bx + 10,
                    by + 167,
                    bw - 20,
                    17,
                    locName(td.id, td.name),
                    0.56,
                    COL_GOLD,
                    TEXT_ALIGN_CENTER,
                    2
                );
                let tagText = locDesc(td.id, run, [td.name]).join(" ");
                if (td.id === "tag_orbital") {
                    const oh = run.orbitalChoice(st);
                    if (oh) tagText = "+3 " + locName(oh, oh);
                }
                drawWrappedTextFit(
                    bx + bw / 2,
                    by + 188,
                    bw - 22,
                    50,
                    tagText,
                    0.56,
                    0.42,
                    COL_WHITE,
                    TEXT_ALIGN_CENTER
                );
            }
        } else {
            drawRoundedBox(bx + 8, by + 135, bw - 16, 109, COL_HUD_WELL, isCurrent ? COL_BOSS_BLIND : COL_DIM, true);
            const bDesc = locDesc(proto.id, run, [proto.name]).join(" ");
            drawWrappedTextFit(bx + bw / 2, by + 148, bw - 22, 88, bDesc, 0.62, 0.44, COL_WHITE, TEXT_ALIGN_CENTER);
        }
    }
    const canReroll = run.canRerollBoss();
    const canSkip = run.blindOnDeck !== "Boss";
    drawBottomControlsBar([
        { btn: "cross", label: "Select Blind" },
        canSkip ? { btn: "triangle", label: "Skip Blind" } : null,
        canReroll ? { btn: "square", label: "Reroll Boss $10" } : null,
        { btn: "select", label: "Run Info" },
        { btn: "r2", label: "View Deck" },
        { btn: "start", label: "Pause" },
    ]);
}
function handleBlindSelectInput(pad, run) {
    if (pad.justPressed(Pads.CROSS)) {
        const res = run.selectBlind();
        if (res.ok) {
            playSfx("whoosh");
            playMusic(run.activeBlind && run.activeBlind.proto.isBoss ? "music4.wav" : "music1.wav");
            ui.focusZone = 0;
            ui.reorderMode = false;
            clampCursors(run);
        } else {
            playSfx("cancel");
            showBanner(res.error || "Error", COL_MULT);
        }
    } else if (pad.justPressed(Pads.TRIANGLE) && run.blindOnDeck !== "Boss") {
        const res = run.skipBlind();
        if (res.ok) {
            playSfx("coin1");
            clampCursors(run);
            if (run.state === "SHOP") showBanner("Entering Shop", COL_GOLD);
        } else {
            playSfx("cancel");
        }
    } else if (pad.justPressed(Pads.SQUARE) && run.canRerollBoss()) {
        const res = run.rerollBoss();
        if (res.ok) {
            playSfx("other1");
            showBanner("Boss Rerolled!", COL_GOLD);
        } else {
            playSfx("cancel");
        }
    } else if (pad.justPressed(Pads.R2)) {
        openDeckViewModal();
    } else if (pad.justPressed(Pads.SELECT)) {
        ui.runInfoTab = 0;
        ui.prevScreen = UI_IN_RUN;
        ui.screen = UI_RUN_INFO;
        playSfx("button");
    } else if (pad.justPressed(Pads.START)) {
        ui.optionsCursor = 0;
        ui.prevScreen = UI_IN_RUN;
        ui.screen = UI_PAUSE;
        playSfx("button");
    }
}
function startScoringAnimation(playRes, prevChips) {
    const r = (playRes.result);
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
function stepScoringAnimation(run) {
    const anim = ui.scoringAnim;
    if (!anim) return;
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
    ui.scoringAnim = null;
    clampCursors(run);
    if (run.state === "ROUND_EVAL") {
        playSfx("win");
        playMusic("music1.wav");
    } else if (run.state === "GAME_OVER") {
        playSfx("crumple1");
    }
}
function stepDiscardAnimation(run) {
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
function drawTableScreen(run) {
    const isBoss = !!(run.activeBlind && run.activeBlind.proto.isBoss);
    drawSwirlBackground(isBoss ? 2 : 1);
    drawLeftHud(run);
    const da = ui.discardAnim;
    const busyAnim = !!(ui.scoringAnim || da);
    drawTopTrays(run, busyAnim ? -1 : ui.focusZone);
    const anim = ui.scoringAnim;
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
function handleTableInput(pad, run, nav) {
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
        const prevHand = run.hand.map((c, idx) => ({ uid: c.uid, card: c, idx, selected: !!c.selected }));
        const res = run.discardSelectedCards();
        if (res.ok) {
            playSfx("cardSlide1");
            ui.reorderMode = false;
            const keptUids = Object.create(null);
            for (let i = 0; i < prevHand.length; i++) {
                if (!prevHand[i].selected) keptUids[prevHand[i].uid] = true;
            }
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
function drawRoundEvalScreen(run) {
    drawSwirlBackground(3);
    drawLeftHud(run);
    drawTopTrays(run, -1);
    drawPanel(168, 110, 464, 296, COL_DARK_PANEL, COL_GOLD);
    const eb = run.evalBreakdown;
    const title =
        eb && eb.blindProto ? locName(eb.blindProto.id, eb.blindProto.name) + " DEFEATED!" : "ROUND COMPLETE!";
    drawFittedText(400, 118, title, 0.92, COL_GOLD, TEXT_ALIGN_CENTER, 436, 0.6);
    if (eb) {
        const rows = [
            { label: "Blind Reward", val: "+$" + eb.blindDollars, col: COL_GOLD },
            { label: "Remaining Hands (" + eb.handsLeft + ")", val: "+$" + eb.handsBonus, col: COL_CHIPS },
        ];
        if (eb.discardsBonus > 0) {
            rows.push({
                label: "Remaining Discards (" + eb.discardsLeft + ")",
                val: "+$" + eb.discardsBonus,
                col: COL_MULT,
            });
        }
        if (eb.jokerDollars !== 0) {
            rows.push({
                label: "Jokers (Rental / Income)",
                val: (eb.jokerDollars >= 0 ? "+$" : "-$") + Math.abs(eb.jokerDollars),
                col: eb.jokerDollars >= 0 ? COL_GREEN : COL_MULT,
            });
        }
        if (eb.investmentDollars > 0) {
            rows.push({ label: "Investment Tag", val: "+$" + eb.investmentDollars, col: COL_PURPLE });
        }
        rows.push({ label: "Interest", val: "+$" + eb.interestDollars, col: COL_GOLD });
        for (let i = 0; i < rows.length; i++) {
            const ry = 152 + i * 32;
            drawRoundedBox(186, ry, 428, 26, COL_INNER_PANEL, COL_DIM, true);
            drawBoxText(186, ry, 342, 26, rows[i].label, 0.7, COL_WHITE, TEXT_ALIGN_LEFT, 12);
            drawBoxText(520, ry, 94, 26, rows[i].val, 0.76, rows[i].col, TEXT_ALIGN_RIGHT, 12);
        }
        drawRoundedBox(220, 354, 360, 38, COL_GREEN, COL_GOLD, true);
        drawBoxText(
            220,
            354,
            360,
            38,
            "CASH OUT: +$" + eb.totalCashout + "  [X]",
            0.88,
            COL_WHITE,
            TEXT_ALIGN_CENTER,
            12
        );
    }
    drawBottomControlsBar([
        { btn: "cross", label: "Cash Out" },
        { btn: "square", label: "Cash Out" },
        { btn: "select", label: "Run Info" },
        { btn: "r2", label: "Deck" },
    ]);
}
function handleRoundEvalInput(pad, run) {
    if (pad.justPressed(Pads.CROSS) || pad.justPressed(Pads.SQUARE)) {
        const res = run.cashOut();
        if (res.ok) {
            playSfx("coin1");
            ui.shopFocus = 0;
            ui.shopCardCursor = 0;
            ui.shopVoucherCursor = 0;
            ui.shopPackCursor = 0;
            clampCursors(run);
        } else {
            playSfx("cancel");
        }
    } else if (pad.justPressed(Pads.R2)) {
        openDeckViewModal();
    } else if (pad.justPressed(Pads.SELECT)) {
        ui.runInfoTab = 0;
        ui.prevScreen = UI_IN_RUN;
        ui.screen = UI_RUN_INFO;
        playSfx("button");
    } else if (pad.justPressed(Pads.START)) {
        ui.optionsCursor = 0;
        ui.prevScreen = UI_IN_RUN;
        ui.screen = UI_PAUSE;
        playSfx("button");
    }
}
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
function drawShopScreen(run) {
    drawSwirlBackground(0);
    drawLeftHud(run);
    drawTopTrays(run, ui.shopFocus === 3 ? 1 : ui.shopFocus === 4 ? 2 : -1);
    const shop = run.shop;
    drawPanel(168, 110, 464, 296, COL_DARK_PANEL, COL_GOLD);
    drawBoxText(176, 114, 102, 24, "SHOP", 0.9, COL_GOLD, TEXT_ALIGN_LEFT, 4);
    const rrLabel = run.rerollCost === 0 ? "[Sq] Reroll FREE" : "[Sq] Reroll $" + run.rerollCost;
    drawRoundedBox(282, 114, 174, 24, COL_GREEN, run.canRerollShop() ? COL_WHITE : COL_DIM, true);
    drawBoxText(282, 114, 174, 24, rrLabel, 0.64, COL_WHITE, TEXT_ALIGN_CENTER, 6);
    drawRoundedBox(462, 114, 158, 24, COL_MULT, COL_WHITE, true);
    drawBoxText(462, 114, 158, 24, "[Tri] Next Round", 0.64, COL_WHITE, TEXT_ALIGN_CENTER, 6);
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
function handleShopInput(pad, run, nav) {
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
function drawPackOpenScreen(run) {
    drawSwirlBackground(1);
    drawLeftHud(run);
    drawTopTrays(run, -1);
    const pk = run.pack;
    if (!pk) return;
    const hasHand = !!(pk.handDealt && run.hand.length > 0);
    drawPanel(168, 110, 464, 296, COL_DARK_PANEL, COL_PURPLE);
    drawFittedText(182, 115, locName(pk.id, pk.name), 0.86, COL_GOLD, TEXT_ALIGN_LEFT, 276, 0.56);
    drawFittedText(618, 117, "Choose: " + pk.choicesLeft, 0.7, COL_CHIPS, TEXT_ALIGN_RIGHT, 150, 0.5);
    const count = pk.items.length;
    const spacing = Math.min(82, Math.floor(420 / Math.max(1, count)));
    const startX = Math.round(400 - (count * spacing - (spacing - 48)) / 2);
    for (let i = 0; i < count; i++) {
        const ix = startX + i * spacing;
        const iy = 142;
        if (ui.packFocus === 0 && ui.packCursor === i) {
            drawRoundedBox(ix - 4, iy - 4, 56, 74, COL_HUD_BOX, COL_GOLD, true);
        }
    }
    const pOrder = ["Joker", "Consumable", "PlayingCard"];
    for (let t = 0; t < pOrder.length; t++) {
        const targetType = pOrder[t];
        for (let i = 0; i < count; i++) {
            const entry = pk.items[i];
            if (entry.packType !== targetType) continue;
            const ix = startX + i * spacing;
            const iy = 142;
            if (entry.packType === "Joker") drawJokerSprite(entry.item, ix, iy, 48, 66, { deckKey: run.deckKey });
            else if (entry.packType === "Consumable") drawConsumableSprite(entry.item, ix, iy, 48, 64);
            else drawPlayingCardSprite(entry.item, run, ix, iy, 48, 64, false, true);
        }
    }
    const sel = (pk.items[ui.packCursor]);
    const descY = hasHand ? 216 : 238;
    const descH = hasHand ? 70 : 122;
    drawRoundedBox(178, descY, 444, descH, COL_INNER_PANEL, COL_DIM, true);
    if (sel) {
        let sName = "";
        let sDesc = "";
        switch (sel.packType) {
            case "PlayingCard": {
                sName = formatCardTitle(sel.item, true);
                const effText = formatCardEffects(sel.item, true);
                sDesc = effText ? effText : "Add this card permanently to your deck.";
                break;
            }
            case "Joker": {
                sName = locName(sel.item.id, sel.item.name);
                const modText = formatJokerModifiers(sel.item);
                sDesc = locDesc(sel.item.id, run, [sName]).join(" ") + (modText ? "  (" + modText + ")" : "");
                break;
            }
            case "Consumable": {
                sName = locName(sel.item.id, sel.item.name);
                sDesc = locDesc(sel.item.id, run, [sName]).join(" ");
                break;
            }
            default:
                assertNever(sel);
        }
        drawFittedText(400, descY + 5, sName, 0.76, COL_GOLD, TEXT_ALIGN_CENTER, 424, 0.5);
        drawWrappedTextFit(400, descY + 28, 420, descH - 34, sDesc, 0.64, 0.44, COL_WHITE, TEXT_ALIGN_CENTER);
    }
    if (hasHand) {
        const selCnt = selectedHandIndices(run).length;
        drawRoundedBox(178, 290, 444, 108, COL_FELT_TRAY, ui.packFocus === 1 ? COL_GOLD : COL_DIM, true);
        drawBoxText(
            184,
            292,
            190,
            16,
            "Hand " + run.hand.length + "/" + run.handSize,
            0.56,
            COL_WHITE,
            TEXT_ALIGN_LEFT,
            2
        );
        drawBoxText(
            426,
            292,
            190,
            16,
            "Selected: " + selCnt,
            0.56,
            selCnt > 0 ? COL_GOLD : COL_GRAY,
            TEXT_ALIGN_RIGHT,
            2
        );
        const hLen = run.hand.length;
        const cw = 46;
        const ch = 62;
        const hSpan = hLen <= 1 ? 0 : Math.min(50, Math.floor((426 - cw) / (hLen - 1)));
        const hStartX = Math.round(400 - ((hLen - 1) * hSpan + cw) / 2);
        for (let i = 0; i < hLen; i++) {
            const c = run.hand[i];
            const targetAnimY = c.selected ? -14 : ui.packFocus === 1 && ui.handCursor === i ? -5 : 0;
            c.animY = (c.animY || 0) + (targetAnimY - (c.animY || 0)) * 0.35;
            const cx = hStartX + i * hSpan;
            const cy = 326;
            drawPlayingCardSprite(c, run, cx, cy, cw, ch, false, true);
            if (ui.packFocus === 1 && ui.handCursor === i) {
                drawRect(cx - 2, Math.round(cy + c.animY) - 3, cw + 4, 2, COL_GOLD);
            }
        }
    }
    drawBottomControlsBar([
        hasHand ? { btn: "up", label: ui.packFocus === 0 ? "Target Hand" : "Pack" } : null,
        { btn: "cross", label: ui.packFocus === 1 ? "Select Target" : "Choose" },
        hasHand && ui.packFocus === 1 ? { btn: "circle", label: "Deselect" } : null,
        { btn: "triangle", label: "Skip Pack" },
        { btn: "select", label: "Run Info" },
        { btn: "r2", label: "Deck" },
    ]);
}
function handlePackOpenInput(pad, run, nav) {
    clampCursors(run);
    const pk = run.pack;
    if (!pk) return;
    const hasHand = !!(pk.handDealt && run.hand.length > 0);
    if (!hasHand) ui.packFocus = 0;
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
    if (hasHand && (nav.up(pad) || nav.down(pad))) {
        ui.packFocus = ui.packFocus === 0 ? 1 : 0;
        playSfx("card1");
    } else if (nav.left(pad)) {
        if (ui.packFocus === 0 && pk.items.length > 0) {
            ui.packCursor = (ui.packCursor - 1 + pk.items.length) % pk.items.length;
        } else if (ui.packFocus === 1 && run.hand.length > 0) {
            ui.handCursor = (ui.handCursor - 1 + run.hand.length) % run.hand.length;
        }
        playSfx("card1");
    } else if (nav.right(pad)) {
        if (ui.packFocus === 0 && pk.items.length > 0) {
            ui.packCursor = (ui.packCursor + 1) % pk.items.length;
        } else if (ui.packFocus === 1 && run.hand.length > 0) {
            ui.handCursor = (ui.handCursor + 1) % run.hand.length;
        }
        playSfx("card1");
    } else if (pad.justPressed(Pads.CROSS) || pad.justPressed(Pads.R1)) {
        if (ui.packFocus === 1 && run.hand[ui.handCursor]) {
            const c = run.hand[ui.handCursor];
            c.selected = !c.selected;
            playSfx("card1");
        } else {
            const res = run.pickPackItem(ui.packCursor, selectedHandIndices(run));
            if (res.ok) {
                playSfx("tarot1");
                clampCursors(run);
            } else {
                playSfx("cancel");
                showBanner(res.error || "Select target cards below!", COL_MULT);
                if (hasHand && canPickPackItem(run, ui.packCursor)) {
                    ui.packFocus = 1;
                }
            }
        }
    } else if (pad.justPressed(Pads.CIRCLE)) {
        if (ui.packFocus === 1 && selectedHandIndices(run).length > 0) {
            for (let i = 0; i < run.hand.length; i++) run.hand[i].selected = false;
            playSfx("card1");
        } else {
            const res = run.skipPack();
            if (res.ok) {
                playSfx("cancel");
                clampCursors(run);
            }
        }
    } else if (pad.justPressed(Pads.TRIANGLE)) {
        const res = run.skipPack();
        if (res.ok) {
            playSfx("cancel");
            clampCursors(run);
        }
    }
}
function miniCardBgCol(card, bright) {
    if (!bright) return COL_CARD_PLAYED_BG;
    if (card.enhancement === "m_stone") return COL_ENH_STONE;
    if (card.enhancement === "m_glass") return COL_ENH_GLASS;
    if (card.enhancement === "m_steel") return COL_ENH_STEEL;
    if (card.enhancement === "m_gold") return COL_ENH_GOLD_BG;
    return COL_CARD_WHITE;
}
function miniCardEnhCol(enh) {
    if (!enh) return null;
    switch (enh) {
        case "m_bonus":
            return COL_CHIPS;
        case "m_mult":
            return COL_MULT;
        case "m_wild":
            return COL_GREEN;
        case "m_glass":
            return COL_ENH_GLASS;
        case "m_steel":
            return COL_ENH_STEEL;
        case "m_stone":
            return COL_ENH_STONE;
        case "m_gold":
            return COL_GOLD;
        case "m_lucky":
            return COL_ORANGE;
        default:
            return assertNever(enh);
    }
}
function miniCardBorderCol(card, bright) {
    if (!bright) return COL_DIM;
    if (card.edition === "foil") return COL_CHIPS;
    if (card.edition === "holo") return COL_MULT;
    if (card.edition === "polychrome") return COL_GOLD;
    return miniCardEnhCol(card.enhancement) || COL_GRAY;
}
function miniCardSealCol(seal) {
    if (!seal) return null;
    switch (seal) {
        case "Gold":
            return COL_GOLD;
        case "Red":
            return COL_MULT;
        case "Blue":
            return COL_CHIPS;
        case "Purple":
            return COL_PURPLE;
        default:
            return assertNever(seal);
    }
}
function drawDeckViewModal(run) {
    drawRect(0, 0, 640, 448, COL_MODAL_SCRIM);
    drawPanel(20, 12, 600, 396, COL_DARK_PANEL, COL_GOLD);
    const remainingOnly = ui.deckViewTab === 0;
    const stats = computeDeckStats(run, remainingOnly);
    drawDeckBackSprite(run.deckKey, 30, 16, 22, 30);
    drawStakeChipSprite(run.stakeLevel, 44, 34, 13);
    const deckTitle = run.challengeId
        ? locName(run.challengeId, run.challengeDef ? run.challengeDef.name : run.challengeId)
        : locName(run.deckKey, run.deckDef ? run.deckDef.name : run.deckKey);
    const countSuffix = "  (" + stats.remainingCount + "/" + stats.totalCount + (stats.hasFaceDown ? "?" : "") + ")";
    drawBoxText(60, 15, 272, 32, deckTitle + countSuffix, 0.76, COL_GOLD, TEXT_ALIGN_LEFT, 2);
    const tabLabels = ["Remaining", "Full Deck"];
    for (let t = 0; t < 2; t++) {
        const tx = t === 0 ? 338 : 472;
        const tw = t === 0 ? 128 : 138;
        const active = ui.deckViewTab === t;
        drawRoundedBox(tx, 18, tw, 26, active ? COL_GOLD : COL_INNER_PANEL, active ? COL_WHITE : COL_DIM, true);
        drawBoxText(tx, 18, tw, 26, tabLabels[t], 0.62, active ? COL_BLACK : COL_GRAY, TEXT_ALIGN_CENTER, 4);
    }
    drawRoundedBox(28, 52, 146, 346, COL_INNER_PANEL, COL_DIM, true);
    drawBoxText(
        31,
        55,
        140,
        18,
        stats.effectiveDiffers ? "Base Cards (Eff.)" : "Base Cards",
        0.54,
        stats.effectiveDiffers ? COL_CHIPS : COL_GOLD,
        TEXT_ALIGN_CENTER,
        2
    );
    const fmtStat = (bVal, eVal) => (stats.effectiveDiffers && bVal !== eVal ? bVal + "(" + eVal + ")" : String(bVal));
    const catRows = [
        { label: "Aces", val: fmtStat(stats.base.aces, stats.eff.aces), col: COL_WHITE },
        { label: "Face Cards", val: fmtStat(stats.base.faceCards, stats.eff.faceCards), col: COL_WHITE },
        { label: "Numbered", val: fmtStat(stats.base.numberedCards, stats.eff.numberedCards), col: COL_WHITE },
    ];
    for (let i = 0; i < catRows.length; i++) {
        const ry = 76 + i * 22;
        drawRoundedBox(32, ry, 138, 20, COL_HUD_WELL, COL_DIM, true);
        drawBoxText(35, ry, 92, 20, catRows[i].label, 0.5, COL_GRAY, TEXT_ALIGN_LEFT, 2);
        drawBoxText(124, ry, 44, 20, catRows[i].val, 0.54, catRows[i].col, TEXT_ALIGN_RIGHT, 2);
    }
    drawRect(34, 144, 134, 1, COL_DIM);
    for (let s = 0; s < SUITS.length; s++) {
        const suit = SUITS[s];
        const ry = 148 + s * 22;
        const sCol = suitPanelTextColor(suit);
        drawRoundedBox(32, ry, 138, 20, COL_HUD_WELL, COL_DIM, true);
        drawBoxText(35, ry, 86, 20, suitFullName(suit), 0.52, sCol, TEXT_ALIGN_LEFT, 2);
        drawBoxText(
            120,
            ry,
            48,
            20,
            fmtStat(stats.base.suitCounts[suit], stats.eff.suitCounts[suit]),
            0.56,
            sCol,
            TEXT_ALIGN_RIGHT,
            2
        );
    }
    if (stats.base.stones > 0) {
        drawRoundedBox(32, 238, 138, 20, COL_HUD_WELL, COL_ENH_STONE, true);
        drawBoxText(35, 238, 86, 20, "Stones", 0.52, COL_WHITE, TEXT_ALIGN_LEFT, 2);
        drawBoxText(120, 238, 48, 20, String(stats.base.stones), 0.56, COL_WHITE, TEXT_ALIGN_RIGHT, 2);
    }
    drawRoundedBox(32, 294, 138, 98, COL_HUD_BOX, COL_DIM, true);
    const pileRows = [
        { label: "Remaining", val: run.deck.length, col: COL_CHIPS },
        { label: "In Hand", val: run.hand.length, col: COL_WHITE },
        { label: "Discard", val: run.discardPile.length, col: COL_GRAY },
        { label: "Destroyed", val: run.destroyedCards.length, col: COL_MULT },
    ];
    for (let p = 0; p < pileRows.length; p++) {
        const py = 298 + p * 23;
        drawBoxText(36, py, 92, 20, pileRows[p].label, 0.52, pileRows[p].col, TEXT_ALIGN_LEFT, 2);
        drawBoxText(126, py, 40, 20, String(pileRows[p].val), 0.56, pileRows[p].col, TEXT_ALIGN_RIGHT, 2);
    }
    drawRoundedBox(178, 52, 68, 346, COL_INNER_PANEL, COL_DIM, true);
    drawBoxText(180, 53, 64, 15, "Ranks", 0.48, COL_GOLD, TEXT_ALIGN_CENTER, 1);
    for (let i = 0; i < RANKS_DESC.length; i++) {
        const rId = RANKS_DESC[i];
        const ry = 69 + i * 25;
        const cnt = stats.base.rankCounts[rId] || 0;
        const cntCol = cnt > 4 ? COL_GOLD : cnt > 0 ? COL_WHITE : COL_DIM;
        const rCol = rId === 14 ? COL_GOLD : rId >= 11 ? COL_CHIPS : COL_GRAY;
        drawRoundedBox(182, ry, 60, 22, COL_HUD_WELL, cnt > 0 ? COL_DIM : COL_HUD_BOX, true);
        drawBoxText(185, ry, 26, 22, RANK_SHORT_BY_ID[rId], 0.54, rCol, TEXT_ALIGN_LEFT, 2);
        drawBoxText(210, ry, 29, 22, String(cnt), 0.58, cntCol, TEXT_ALIGN_RIGHT, 2);
    }
    drawRoundedBox(250, 52, 362, 346, COL_INNER_PANEL, COL_DIM, true);
    const bySuit = { Spades: [], Hearts: [], Clubs: [], Diamonds: [] };
    const stones = [];
    const pushCards = (arr, isInDeck) => {
        for (let i = 0; i < arr.length; i++) {
            const card = arr[i];
            const entry = { card, inDeck: isInDeck };
            if (card.enhancement === "m_stone") stones.push(entry);
            else if (bySuit[card.suit]) bySuit[card.suit].push(entry);
        }
    };
    pushCards(run.deck, true);
    pushCards(run.hand, false);
    pushCards(run.discardPile, false);
    for (let s = 0; s < SUITS.length; s++) {
        bySuit[SUITS[s]].sort((a, b) => b.card.rank - a.card.rank || (a.inDeck === b.inDeck ? 0 : a.inDeck ? -1 : 1));
    }
    const hasStones = stones.length > 0;
    const stripGap = hasStones ? 3 : 4;
    const stripH = hasStones ? 68 : 80;
    const trayX = 300;
    const trayW = 304;
    for (let s = 0; s < SUITS.length; s++) {
        const suit = SUITS[s];
        const list = bySuit[suit];
        const sy = 58 + s * (stripH + stripGap);
        const sColPanel = suitPanelTextColor(suit);
        const sColCard = suitDarkTextColor(suit);
        drawRoundedBox(255, sy, 352, stripH, COL_HUD_WELL, COL_DIM, true);
        drawBoxText(
            256,
            sy + 6,
            42,
            Math.floor((stripH - 12) / 2),
            suitShortName(suit),
            0.54,
            sColPanel,
            TEXT_ALIGN_CENTER,
            2
        );
        const dispCount = remainingOnly ? stats.base.suitCounts[suit] : list.length;
        drawBoxText(
            256,
            sy + Math.floor(stripH / 2),
            42,
            Math.floor((stripH - 12) / 2),
            String(dispCount),
            0.6,
            COL_WHITE,
            TEXT_ALIGN_CENTER,
            2
        );
        const n = list.length;
        if (n === 0) {
            drawBoxText(trayX, sy, trayW, stripH, "-", 0.62, COL_DIM, TEXT_ALIGN_CENTER, 4);
            continue;
        }
        const twoRows = n > 13;
        const perRow = twoRows ? Math.ceil(n / 2) : n;
        const cw = twoRows ? 20 : 21;
        const ch = twoRows ? Math.floor((stripH - 10) / 2) : Math.min(44, stripH - 14);
        const step = perRow <= 1 ? 0 : Math.min(23, Math.floor((trayW - cw) / (perRow - 1)));
        for (let i = 0; i < n; i++) {
            const rowIdx = twoRows ? Math.floor(i / perRow) : 0;
            const colIdx = twoRows ? i % perRow : i;
            const cx = trayX + colIdx * step;
            const cy = twoRows ? sy + 4 + rowIdx * (ch + 2) : Math.round(sy + (stripH - ch) / 2);
            const entry = list[i];
            const card = entry.card;
            const faceHidden = card.faceDown && remainingOnly;
            const bright = !remainingOnly || entry.inDeck || faceHidden;
            if (faceHidden) {
                drawRoundedBox(cx, cy, cw, ch, COL_HUD_BOX, COL_GRAY, true);
                drawBoxText(cx, cy, cw, ch, "?", 0.54, COL_GOLD, TEXT_ALIGN_CENTER, 1);
                continue;
            }
            const bg = miniCardBgCol(card, bright);
            const border = miniCardBorderCol(card, bright);
            drawRect(cx, cy, cw, ch, border);
            drawRect(cx + 1, cy + 1, cw - 2, ch - 2, bg);
            if (bright && card.edition) {
                drawRect(cx + 1, cy + 1, cw - 2, 2, border);
            }
            const enhBadgeCol = bright ? miniCardEnhCol(card.enhancement) : null;
            if (enhBadgeCol && card.edition) {
                drawRect(cx + 2, cy + 4, 3, 3, enhBadgeCol);
            }
            const fg = bright ? sColCard : COL_CARD_PLAYED_FG;
            drawBoxText(cx, cy, cw, ch, card.label, cw >= 21 ? 0.52 : 0.46, fg, TEXT_ALIGN_CENTER, 1);
            const sealCol = miniCardSealCol(card.seal);
            if (sealCol && bright) {
                drawRect(cx + cw - 5, cy + ch - 5, 4, 4, sealCol);
            }
            if (card.debuff) {
                drawRect(cx + 1, cy + 1, 5, 5, COL_MULT);
            }
        }
    }
    if (hasStones) {
        const sy = 344;
        drawRoundedBox(255, sy, 352, 48, COL_HUD_WELL, COL_ENH_STONE, true);
        drawBoxText(256, sy + 4, 42, 20, "Stone", 0.5, COL_GRAY, TEXT_ALIGN_CENTER, 2);
        drawBoxText(
            256,
            sy + 24,
            42,
            20,
            String(remainingOnly ? stats.base.stones : stones.length),
            0.56,
            COL_WHITE,
            TEXT_ALIGN_CENTER,
            2
        );
        const sn = stones.length;
        const scw = 21;
        const sch = 32;
        const sStep = sn <= 1 ? 0 : Math.min(23, Math.floor((trayW - scw) / (sn - 1)));
        for (let i = 0; i < Math.min(sn, 14); i++) {
            const entry = stones[i];
            const card = entry.card;
            const bright = !remainingOnly || entry.inDeck;
            const cx = trayX + i * sStep;
            const cy = sy + 8;
            const sBorder = bright ? (card.edition ? miniCardBorderCol(card, true) : COL_WHITE) : COL_DIM;
            drawRect(cx, cy, scw, sch, sBorder);
            drawRect(cx + 1, cy + 1, scw - 2, sch - 2, bright ? COL_ENH_STONE : COL_CARD_PLAYED_BG);
            if (bright && card.edition) {
                drawRect(cx + 1, cy + 1, scw - 2, 2, sBorder);
            }
            drawBoxText(cx, cy, scw, sch, "S", 0.5, bright ? COL_WHITE : COL_CARD_PLAYED_FG, TEXT_ALIGN_CENTER, 1);
            const sealCol = miniCardSealCol(card.seal);
            if (sealCol && bright) {
                drawRect(cx + scw - 5, cy + sch - 5, 4, 4, sealCol);
            }
            if (card.debuff) {
                drawRect(cx + 1, cy + 1, 5, 5, COL_MULT);
            }
        }
    }
    drawBottomControlsBar([
        { btn: "l1", label: remainingOnly ? "Full Deck" : "Remaining" },
        { btn: "circle", label: "Close" },
        { btn: "r2", label: "Close" },
    ]);
}
function handleDeckViewInput(pad, nav) {
    if (
        pad.justPressed(Pads.L1) ||
        pad.justPressed(Pads.R1) ||
        pad.justPressed(Pads.TRIANGLE) ||
        (nav && (nav.left(pad) || nav.right(pad)))
    ) {
        ui.deckViewTab = ui.deckViewTab === 0 ? 1 : 0;
        playSfx("card1");
    } else if (pad.justPressed(Pads.CIRCLE) || pad.justPressed(Pads.R2) || pad.justPressed(Pads.CROSS)) {
        ui.screen = UI_IN_RUN;
        playSfx("button");
    } else if (pad.justPressed(Pads.SELECT)) {
        ui.runInfoTab = 0;
        ui.screen = UI_RUN_INFO;
        playSfx("button");
    }
}
function drawRunInfoModal(run) {
    drawRect(0, 0, 640, 448, COL_MODAL_SCRIM);
    drawPanel(20, 14, 600, 392, COL_DARK_PANEL, COL_GOLD);
    const tabs = ["Hands", "Blinds", "Vouchers / Deck"];
    drawFittedText(34, 20, "RUN INFO  |  Seed: " + run.seed, 0.76, COL_GOLD, TEXT_ALIGN_LEFT, 248, 0.52);
    for (let t = 0; t < tabs.length; t++) {
        const tx = 290 + t * 108;
        const active = ui.runInfoTab === t;
        drawRoundedBox(tx, 18, 104, 24, active ? COL_GOLD : COL_INNER_PANEL, active ? COL_WHITE : COL_DIM, true);
        drawBoxText(tx, 18, 104, 24, tabs[t], 0.6, active ? COL_BLACK : COL_GRAY, TEXT_ALIGN_CENTER, 4);
    }
    if (ui.runInfoTab === 0) {
        const visibleHands = [];
        for (let i = 0; i < HAND_LIST.length; i++) {
            const hKey = HAND_LIST[i];
            if (run.hands[hKey] && run.hands[hKey].visible) visibleHands.push(hKey);
        }
        let y = 52;
        const rowH = visibleHands.length > 9 ? 26 : 34;
        const scale = visibleHands.length > 9 ? 0.66 : 0.74;
        for (let i = 0; i < visibleHands.length; i++) {
            const hKey = visibleHands[i];
            const h = run.hands[hKey];
            if (i % 2 === 0) drawRect(32, y - 1, 576, rowH - 2, COL_INNER_PANEL);
            drawBoxText(
                36,
                y,
                58,
                rowH - 2,
                "Lv." + h.level,
                scale,
                h.level > 1 ? COL_GOLD : COL_GRAY,
                TEXT_ALIGN_LEFT,
                4
            );
            drawBoxText(96, y, 198, rowH - 2, locName(hKey, hKey), scale, COL_WHITE, TEXT_ALIGN_LEFT, 4);
            drawBoxText(
                298,
                y,
                160,
                rowH - 2,
                formatNumber(h.chips) + " x " + h.mult,
                scale,
                COL_CHIPS,
                TEXT_ALIGN_CENTER,
                4
            );
            drawBoxText(464, y, 138, rowH - 2, "Played: " + h.played + "x", scale, COL_GRAY, TEXT_ALIGN_RIGHT, 4);
            y += rowH;
        }
    } else if (ui.runInfoTab === 1) {
        const stages = ["Small", "Big", "Boss"];
        for (let i = 0; i < 3; i++) {
            const st = stages[i];
            const proto = getStageBlindProto(run, st);
            const y = 62 + i * 106;
            drawRoundedBox(36, y, 568, 94, COL_INNER_PANEL, run.blindOnDeck === st ? COL_GOLD : COL_DIM, true);
            drawBlindSprite(proto, 50, y + 20, 52);
            drawFittedText(118, y + 12, locName(proto.id, proto.name), 0.88, COL_GOLD, TEXT_ALIGN_LEFT, 230, 0.56);
            drawFittedText(
                588,
                y + 14,
                formatNumber(run.blindRequirement(proto, run.blindAnte)) + " Chips  |  $" + run.blindReward(proto),
                0.7,
                COL_CHIPS,
                TEXT_ALIGN_RIGHT,
                224,
                0.48
            );
            const desc = proto.isBoss ? locDesc(proto.id, run, [proto.name]).join(" ") : "No special Boss effect.";
            drawWrappedTextFit(118, y + 44, 466, 40, desc, 0.66, 0.48, COL_WHITE, TEXT_ALIGN_LEFT);
        }
    } else {
        const allCards = run.deck.concat(run.hand, run.discardPile);
        const suitCounts = { Spades: 0, Hearts: 0, Clubs: 0, Diamonds: 0 };
        for (let i = 0; i < allCards.length; i++) {
            if (allCards[i].enhancement === "m_stone") continue;
            suitCounts[allCards[i].suit] = (suitCounts[allCards[i].suit] || 0) + 1;
        }
        drawRoundedBox(36, 56, 272, 180, COL_INNER_PANEL, COL_DIM, true);
        drawFittedText(50, 62, "Full Deck (" + allCards.length + ")", 0.76, COL_GOLD, TEXT_ALIGN_LEFT, 244, 0.52);
        for (let i = 0; i < SUITS.length; i++) {
            const sk = SUITS[i];
            drawBoxText(50, 92 + i * 32, 168, 24, suitFullName(sk), 0.72, suitPanelTextColor(sk), TEXT_ALIGN_LEFT, 4);
            drawBoxText(222, 92 + i * 32, 72, 24, String(suitCounts[sk]), 0.76, COL_CHIPS, TEXT_ALIGN_RIGHT, 4);
        }
        drawRoundedBox(322, 56, 282, 332, COL_INNER_PANEL, COL_DIM, true);
        const vKeys = Object.keys(run.usedVouchers || {});
        drawFittedText(336, 62, "Redeemed Vouchers (" + vKeys.length + ")", 0.74, COL_GOLD, TEXT_ALIGN_LEFT, 254, 0.52);
        for (let i = 0; i < Math.min(10, vKeys.length); i++) {
            drawFittedText(
                338,
                94 + i * 26,
                "- " + locName(vKeys[i], vKeys[i]),
                0.66,
                COL_WHITE,
                TEXT_ALIGN_LEFT,
                252,
                0.48
            );
        }
        if (vKeys.length === 0) {
            drawBoxText(322, 160, 282, 40, "None yet", 0.7, COL_DIM, TEXT_ALIGN_CENTER, 8);
        }
        drawRoundedBox(36, 246, 272, 142, COL_INNER_PANEL, COL_DIM, true);
        drawBoxText(
            46,
            254,
            252,
            24,
            "Remaining: " + run.deck.length + "/" + allCards.length,
            0.72,
            COL_WHITE,
            TEXT_ALIGN_LEFT,
            4
        );
        drawBoxText(46, 282, 252, 24, "Discard Pile: " + run.discardPile.length, 0.72, COL_GRAY, TEXT_ALIGN_LEFT, 4);
        drawBoxText(46, 310, 252, 24, "Destroyed: " + run.destroyedCards.length, 0.72, COL_MULT, TEXT_ALIGN_LEFT, 4);
        drawBoxText(46, 344, 252, 30, "[R2] Open View Deck", 0.58, COL_GOLD, TEXT_ALIGN_LEFT, 4);
    }
    drawBottomControlsBar([
        { btn: "l1", label: "Tab" },
        { btn: "r2", label: "View Deck" },
        { btn: "circle", label: "Close" },
        { btn: "select", label: "Close" },
    ]);
}
function handleRunInfoInput(pad) {
    if (pad.justPressed(Pads.L1)) {
        ui.runInfoTab = (ui.runInfoTab + 2) % 3;
        playSfx("card1");
    } else if (pad.justPressed(Pads.R1)) {
        ui.runInfoTab = (ui.runInfoTab + 1) % 3;
        playSfx("card1");
    } else if (pad.justPressed(Pads.R2)) {
        openDeckViewModal();
    } else if (pad.justPressed(Pads.CIRCLE) || pad.justPressed(Pads.SELECT) || pad.justPressed(Pads.CROSS)) {
        ui.screen = UI_IN_RUN;
        playSfx("button");
    }
}
function drawEndScreen(run, isVictory) {
    drawSwirlBackground(isVictory ? 3 : 2);
    drawPanel(100, 62, 440, 298, COL_DARK_PANEL, isVictory ? COL_GOLD : COL_MULT);
    const hdr = isVictory ? "YOU WIN! ANTE 8 CLEARED!" : "GAME OVER";
    drawFittedText(320, 78, hdr, 1.0, isVictory ? COL_GOLD : COL_MULT, TEXT_ALIGN_CENTER, 412, 0.64);
    drawDeckBackSprite(run.deckKey, 260, 114, 48, 64);
    drawStakeChipSprite(run.stakeLevel, 326, 124, 44);
    drawFittedText(
        320,
        186,
        locName(run.deckKey, run.deckKey) + "  |  Seed: " + run.seed,
        0.76,
        COL_WHITE,
        TEXT_ALIGN_CENTER,
        412,
        0.54
    );
    drawFittedText(
        320,
        212,
        "Ante: " + run.ante + "  |  Round: " + run.round,
        0.78,
        COL_CHIPS,
        TEXT_ALIGN_CENTER,
        412,
        0.54
    );
    drawFittedText(320, 238, "Money: $" + run.dollars, 0.82, COL_GOLD, TEXT_ALIGN_CENTER, 412, 0.54);
    if (isVictory) {
        drawText(320, 276, "Press [X] for ENDLESS MODE", 0.8, COL_GREEN, TEXT_ALIGN_CENTER);
    } else {
        drawText(320, 276, "Press [X] to Retry Deck & Stake", 0.8, COL_GREEN, TEXT_ALIGN_CENTER);
    }
    drawText(320, 308, "Press [Triangle] for Main Menu", 0.74, COL_GRAY, TEXT_ALIGN_CENTER);
    drawBottomControlsBar([
        { btn: "cross", label: isVictory ? "Endless Mode" : "New Run" },
        { btn: "triangle", label: "Main Menu" },
    ]);
}
function handleEndScreenInput(pad, run, isVictory, startNewRunCb) {
    if (pad.justPressed(Pads.CROSS)) {
        if (isVictory) {
            const res = run.enterEndlessMode();
            if (res.ok) playSfx("win");
        } else {
            startNewRunCb(run.challengeId || null);
        }
    } else if (pad.justPressed(Pads.TRIANGLE)) {
        ui.run = null;
        ui.scoringAnim = null;
        ui.discardAnim = null;
        ui.screen = UI_TITLE;
        playSfx("button");
        playMusic("music1.wav");
    }
}

// ---- src/entry.js ----
initLocalizationIndex({
    pokerHands: DATA_POKER_HANDS,
    decks: DATA_DECKS,
    blinds: DATA_BLINDS,
    enhancements: DATA_ENHANCEMENTS,
    jokers: DATA_JOKERS,
    tarots: DATA_TAROTS,
    planets: DATA_PLANETS,
    spectrals: DATA_SPECTRALS,
    vouchers: DATA_VOUCHERS,
    boosters: DATA_BOOSTERS,
    tags: DATA_TAGS,
    stakes: DATA_STAKES,
    challenges: DATA_CHALLENGES,
    challengeRules: DATA_CHALLENGE_RULES,
});
ui.saveData = loadSaveData();
ui.saveStatus = getLastSaveStatus();
ui.profileCur = ui.saveData.activeProfile || 0;
ui.profile = ui.saveData.profiles[ui.profileCur] || ui.saveData.profiles[0];
if (ui.saveData.settings) {
    ui.gameSpeed = ui.saveData.settings.gameSpeed || 1;
    ui.musicEnabled = ui.saveData.settings.musicOn !== false;
    ui.sfxEnabled = ui.saveData.settings.sfxOn !== false;
    ui.highContrast = !!ui.saveData.settings.highContrast;
    ui.showRunStickers = ui.saveData.settings.showRunStickers !== false;
}
function startNewRunFromUi(challengeId) {
    const isChal = !!challengeId;
    const deckDef = DECK_DEFS[ui.selectedDeckIdx] || DECK_DEFS[0];
    const seedStr = !isChal && ui.seededMode ? ui.seedChars.join("") : generateRandomSeed();
    ui.run = new BalatroRun({
        deckKey: deckDef.id,
        stakeLevel: ui.selectedStakeLevel,
        seed: seedStr,
        seeded: !isChal && ui.seededMode,
        challengeId: challengeId || null,
        unlockedKeys: getUnlockedKeysMap(ui.profile),
        onEvent(type, payload, runObj) {
            const newlyUnlocked = recordRunEvent(ui.profile, type, payload, runObj);
            if (newlyUnlocked && newlyUnlocked.length > 0) {
                for (let i = 0; i < newlyUnlocked.length; i++) {
                    const u = newlyUnlocked[i];
                    showBanner("Unlocked: " + locName(u.id, u.id), COL_GOLD, 180);
                }
                ui.unlockToasts.push(...newlyUnlocked);
                persistSaveData(ui.saveData);
                ui.saveStatus = getLastSaveStatus();
            } else if (type === "win" || type === "game_over" || type === "ante_up") {
                persistSaveData(ui.saveData);
                ui.saveStatus = getLastSaveStatus();
            }
        },
    });
    if (ui.profile && !ui.run.seeded && !ui.run.challengeId && !ui.profile.allUnlocked) {
        ui.profile.discovered[ui.run.deckKey] = true;
        persistSaveData(ui.saveData);
        ui.saveStatus = getLastSaveStatus();
    }
    ui.scoringAnim = null;
    ui.discardAnim = null;
    ui.focusZone = 0;
    ui.handCursor = 0;
    ui.jokerCursor = 0;
    ui.consCursor = 0;
    ui.reorderMode = false;
    ui.deckViewTab = 0;
    ui.shopFocus = 0;
    ui.shopCardCursor = 0;
    ui.shopVoucherCursor = 0;
    ui.shopPackCursor = 0;
    ui.packFocus = 0;
    ui.packCursor = 0;
    ui.screen = UI_IN_RUN;
    playSfx("whoosh");
    playMusic("music1.wav");
}
const nav = {
    left(p) {
        if (p.justPressed(Pads.LEFT)) return true;
        if (p.lx < -65 && ui.stickCooldown <= 0) {
            ui.stickCooldown = 10;
            return true;
        }
        return false;
    },
    right(p) {
        if (p.justPressed(Pads.RIGHT)) return true;
        if (p.lx > 65 && ui.stickCooldown <= 0) {
            ui.stickCooldown = 10;
            return true;
        }
        return false;
    },
    up(p) {
        if (p.justPressed(Pads.UP)) return true;
        if (p.ly !== undefined && p.ly < -65 && ui.stickCooldown <= 0) {
            ui.stickCooldown = 10;
            return true;
        }
        return false;
    },
    down(p) {
        if (p.justPressed(Pads.DOWN)) return true;
        if (p.ly !== undefined && p.ly > 65 && ui.stickCooldown <= 0) {
            ui.stickCooldown = 10;
            return true;
        }
        return false;
    },
};
function drawCurrentInRunScene(run) {
    if (!run) return;
    if (ui.scoringAnim || ui.discardAnim) {
        drawTableScreen(run);
        return;
    }
    const state = (run.state);
    switch (state) {
        case "BLIND_SELECT":
            drawBlindSelectScreen(run);
            break;
        case "PLAYING":
            drawTableScreen(run);
            break;
        case "ROUND_EVAL":
            drawRoundEvalScreen(run);
            break;
        case "SHOP":
            drawShopScreen(run);
            break;
        case "PACK_OPEN":
            drawPackOpenScreen(run);
            break;
        case "WON":
            drawEndScreen(run, true);
            break;
        case "GAME_OVER":
            drawEndScreen(run, false);
            break;
        default:
            assertNever(state);
    }
}
function stepFrame(pad) {
    if (ui.stickCooldown > 0) ui.stickCooldown--;
    if (ui.screen === UI_TITLE) {
        handleTitleInput(pad, nav);
        drawTitleScreen();
    } else if (ui.screen === UI_PROFILE) {
        handleProfileInput(pad, nav);
        drawProfileScreen();
    } else if (ui.screen === UI_NEW_RUN) {
        handleNewRunInput(pad, nav, startNewRunFromUi);
        drawNewRunScreen();
    } else if (ui.screen === UI_OPTIONS) {
        handleOptionsInput(pad, nav, false, startNewRunFromUi);
        drawOptionsScreen(false);
    } else if (ui.screen === UI_COLLECTION) {
        handleCollectionInput(pad, nav);
        drawCollectionScreen();
    } else if (ui.screen === UI_IN_RUN && ui.run) {
        const run = ui.run;
        if (ui.scoringAnim) {
            handleTableInput(pad, run, nav);
            stepScoringAnimation(run);
        } else if (ui.discardAnim) {
            handleTableInput(pad, run, nav);
            stepDiscardAnimation(run);
        } else {
            const state = (run.state);
            switch (state) {
                case "BLIND_SELECT":
                    handleBlindSelectInput(pad, run);
                    break;
                case "PLAYING":
                    handleTableInput(pad, run, nav);
                    break;
                case "ROUND_EVAL":
                    handleRoundEvalInput(pad, run);
                    break;
                case "SHOP":
                    handleShopInput(pad, run, nav);
                    break;
                case "PACK_OPEN":
                    handlePackOpenInput(pad, run, nav);
                    break;
                case "WON":
                    handleEndScreenInput(pad, run, true, startNewRunFromUi);
                    break;
                case "GAME_OVER":
                    handleEndScreenInput(pad, run, false, startNewRunFromUi);
                    break;
                default:
                    assertNever(state);
            }
        }
        drawCurrentInRunScene(run);
    } else if (ui.screen === UI_PAUSE) {
        if (ui.run) drawCurrentInRunScene(ui.run);
        handleOptionsInput(pad, nav, true, startNewRunFromUi);
        drawOptionsScreen(true);
    } else if (ui.screen === UI_RUN_INFO && ui.run) {
        drawCurrentInRunScene(ui.run);
        handleRunInfoInput(pad);
        drawRunInfoModal(ui.run);
    } else if (ui.screen === UI_DECK_VIEW && ui.run) {
        drawCurrentInRunScene(ui.run);
        handleDeckViewInput(pad, nav);
        drawDeckViewModal(ui.run);
    }
    drawActiveBanner();
}
function runMainLoop() {
    const pad = Pads.get(0);
    playMusic("music1.wav");
    while (true) {
        clearScreen(COL_BLACK);
        pad.update();
        stepFrame(pad);
        flipScreen();
    }
}
if (typeof Pads !== "undefined" && typeof Screen !== "undefined" && !globalThis.__BALATRO_HEADLESS_TEST__) {
    runMainLoop();
}
