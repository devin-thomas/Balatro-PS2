// Bit-exact port of Balatro's RNG layer (functions/misc_functions.lua + LuaJIT 2.1 Tausworthe PRNG).
// Uses 32-bit unsigned integer pairs for 64-bit arithmetic so QuickJS on PS2 MIPS R5900 runs without BigInt overhead.

/** @typedef {import("./contracts.js").HandType} HandType */
/** @typedef {import("./contracts.js").PickKind} PickKind */
/** @typedef {import("./contracts.js").PickSite} PickSite */
/** @typedef {import("./contracts.js").RecordedPick} RecordedPick */

const _dvBuf = new ArrayBuffer(8);
const _dv = new DataView(_dvBuf);

/**
 * @param {string} str
 * @returns {number[]}
 */
function utf8Bytes(str) {
    /** @type {number[]} */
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

/**
 * @param {number} x
 * @returns {number}
 */
export function luaMod1(x) {
    return x - Math.floor(x);
}

/**
 * @param {string | number} s
 * @returns {number}
 */
export function pseudohash(s) {
    const bytes = utf8Bytes(String(s));
    let num = 1.0;
    for (let i = bytes.length - 1; i >= 0; i--) {
        const b = bytes[i];
        const luaI = i + 1;
        num = luaMod1((1.1239285023 / num) * b * Math.PI + Math.PI * luaI);
    }
    return num;
}

/**
 * @param {number} x
 * @returns {number}
 */
export function round13(x) {
    if (!Number.isFinite(x)) return x;
    return Number(x.toFixed(13));
}

// Tausworthe parameters: [k, q, s]
const TW_K = [63, 58, 55, 47];
const TW_Q = [31, 19, 24, 21];
const TW_S = [18, 28, 7, 8];
const TW_SH = [1, 6, 9, 17]; // 64 - k

export class LuaRandom {
    /**
     * @param {Uint32Array} loArr
     * @param {Uint32Array} hiArr
     */
    constructor(loArr, hiArr) {
        /** @type {Uint32Array} */
        this.lo = loArr;
        /** @type {Uint32Array} */
        this.hi = hiArr;
    }

    /**
     * @param {number} d
     * @returns {LuaRandom}
     */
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

    /**
     * @returns {[number, number]}
     */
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

            // (z << q) ^ z   (q < 32 for all 4 generators)
            const slLo = (zLo << q) >>> 0;
            const slHi = ((zHi << q) | (zLo >>> (32 - q))) >>> 0;
            const xLo = (slLo ^ zLo) >>> 0;
            const xHi = (slHi ^ zHi) >>> 0;

            // ((z << q) ^ z) >>> (k - s)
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

            // (z & (u64::MAX << (64 - k))) << s
            // sh = 64 - k < 32, so maskHi = 0xFFFFFFFF, maskLo = (0xFFFFFFFF << sh) >>> 0
            const mLo = (zLo & ((0xffffffff << sh) >>> 0)) >>> 0;
            const mHi = zHi;
            // s < 32 for all 4 generators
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

    /**
     * @returns {number}
     */
    random() {
        const [rLo, rHi] = this.step();
        const uLo = rLo >>> 0;
        const uHi = ((rHi & 0x000fffff) | 0x3ff00000) >>> 0;
        _dv.setUint32(0, uLo, true);
        _dv.setUint32(4, uHi, true);
        return _dv.getFloat64(0, true) - 1.0;
    }

    /**
     * @param {number} m
     * @param {number} n
     * @returns {number}
     */
    randomRange(m, n) {
        const d = this.random();
        return Math.floor(d * (n - m + 1)) + m;
    }
}

export class PickControl {
    /**
     * @param {readonly RecordedPick[] | null} [forcedPicks]
     */
    constructor(forcedPicks = null) {
        /** @type {RecordedPick[]} */
        this.log = [];
        /** @type {Record<PickKind, RecordedPick[]> | null} */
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
        /** @type {string[]} */
        this.problems = [];
        /** @type {number} */
        this.overridden = 0;
        /** @type {number} */
        this.step = 0;
    }

    /**
     * @param {PickSite} site
     * @param {HandType} drawn
     * @param {readonly HandType[] | null} legal
     * @returns {HandType}
     */
    decide(site, drawn, legal) {
        /** @type {HandType} */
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
        /** @type {RecordedPick} */
        const entry = { kind: site.kind, hand, step: this.step };
        if (site.sort_id !== undefined) entry.sort_id = site.sort_id;
        if (site.ante !== undefined) entry.ante = site.ante;
        if (site.blind !== undefined) entry.blind = site.blind;
        this.log.push(entry);
        return hand;
    }

    /**
     * @returns {RecordedPick[]}
     */
    takeLog() {
        const taken = this.log;
        this.log = [];
        return taken;
    }

    /**
     * @returns {RecordedPick[]}
     */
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

export class RngState {
    /**
     * @param {string} seed
     * @param {PickControl | null} [picks]
     */
    constructor(seed, picks = null) {
        /** @type {string} */
        this.seed = String(seed);
        /** @type {number} */
        this.hashedSeed = pseudohash(this.seed);
        /** @type {Record<string, number>} */
        this.states = Object.create(null);
        /** @type {PickControl | null} */
        this.picks = picks || null;
    }

    /**
     * @param {string} key
     * @returns {number}
     */
    pseudoseed(key) {
        let s = this.states[key];
        if (s === undefined) {
            s = pseudohash(key + this.seed);
        }
        s = Math.abs(round13(luaMod1(2.134453429141 + s * 1.72431234)));
        this.states[key] = s;
        return (s + this.hashedSeed) / 2.0;
    }

    /**
     * @param {string} key
     * @returns {number}
     */
    random(key) {
        return LuaRandom.seeded(this.pseudoseed(key)).random();
    }

    /**
     * @param {string} key
     * @param {number} min
     * @param {number} max
     * @returns {number}
     */
    randomRange(key, min, max) {
        return LuaRandom.seeded(this.pseudoseed(key)).randomRange(min, max);
    }

    /**
     * @template T
     * @param {T[]} arr
     * @param {string} key
     * @returns {T[]}
     */
    pseudoshuffle(arr, key) {
        const seedVal = this.pseudoseed(key);
        const lr = LuaRandom.seeded(seedVal);
        if (arr.length > 0) {
            const first = /** @type {{ sortId?: number } | null | undefined} */ (arr[0]);
            if (first && first.sortId !== undefined) {
                arr.sort((a, b) => {
                    const sa = /** @type {{ sortId: number }} */ (/** @type {unknown} */ (a)).sortId;
                    const sb = /** @type {{ sortId: number }} */ (/** @type {unknown} */ (b)).sortId;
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

    /**
     * @template T
     * @param {readonly T[] | null | undefined} arr
     * @param {string} key
     * @returns {T | null}
     */
    pseudorandomElement(arr, key) {
        if (!arr || arr.length === 0) return null;
        const lr = LuaRandom.seeded(this.pseudoseed(key));
        const idx = lr.randomRange(1, arr.length) - 1;
        return arr[idx];
    }
}

const SEED_CHARS = "123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
/**
 * @returns {string}
 */
export function generateRandomSeed() {
    let out = "";
    for (let i = 0; i < 8; i++) {
        out += SEED_CHARS[Math.floor(Math.random() * SEED_CHARS.length)];
    }
    return out;
}
