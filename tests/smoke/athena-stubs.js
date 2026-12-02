// Minimal recording stubs for AthenaEnv QuickJS globals used by src/main.js.
// Intended to be evaluated inside QuickJS prior to importing src/main.js.
// Reference API surface: types/athena.d.ts.

(function installAthenaStubs() {
    const g = globalThis;
    const cfg = g.__SMOKE_CONFIG__ || {};
    const maxFrames = typeof cfg.maxFrames === "number" ? cfg.maxFrames : 320;
    const padScript = cfg.padScript || {};
    const targetSeed = typeof cfg.seed === "string" ? cfg.seed : "9SSSW3UX";

    // Deterministic Math.random so unseeded New Run picks a known 1-hand-clear seed.
    const SEED_CHARS = "123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    let randCall = 0;
    let lcg = 0x12345678;
    Math.random = function deterministicRandom() {
        if (randCall < targetSeed.length) {
            const idx = SEED_CHARS.indexOf(targetSeed[randCall++]);
            return ((idx >= 0 ? idx : 0) + 0.5) / SEED_CHARS.length;
        }
        lcg = (lcg * 1664525 + 1013904223) >>> 0;
        return lcg / 0x100000000;
    };

    // Match AthenaEnv's QuickJS build (no BigInt usage allowed in src/).
    try {
        delete g.BigInt;
    } catch (_e) {
        g.BigInt = undefined;
    }

    const state = {
        frames: 0,
        clearCount: 0,
        rectCount: 0,
        lineCount: 0,
        imageDraws: 0,
        sfxLoaded: [],
        sfxPlayed: [],
        saveWrites: [],
        seenTexts: Object.create(null),
        textTimeline: [],
        files: Object.create(null),
    };
    g.__SMOKE_STATE__ = state;

    g.LINEAR = 1;
    g.NEAREST = 0;

    g.Color = {
        new(r, gCh, b, a = 128) {
            return { r, g: gCh, b, a };
        },
    };

    g.Draw = {
        rect(_x, _y, _w, _h, _col) {
            state.rectCount += 1;
        },
        line(_x1, _y1, _x2, _y2, _col) {
            state.lineCount += 1;
        },
    };

    g.Screen = {
        DEPTH_TEST_ENABLE: 0,
        setParam(_param, _val) {},
        clear(_col) {
            state.clearCount += 1;
        },
        flip() {
            state.frames += 1;
            if (state.frames >= maxFrames) {
                throw new Error("__SMOKE_MAX_FRAMES__");
            }
        },
    };

    g.Image = function StubImage(_path) {
        return {
            width: 512,
            height: 512,
            filter: 0,
            startx: 0,
            starty: 0,
            endx: 0,
            endy: 0,
            color: null,
            angle: 0,
            draw(_x, _y) {
                state.imageDraws += 1;
            },
        };
    };

    g.Font = function StubFont(_path) {
        return {
            scale: 1.0,
            color: null,
            align: 0,
            dropshadow: 0,
            getTextSize(text) {
                const s = String(text ?? "");
                return { width: s.length * 8, height: 14 };
            },
            print(_x, _y, text) {
                const s = String(text ?? "");
                if (s && !state.seenTexts[s]) {
                    state.seenTexts[s] = true;
                    state.textTimeline.push({ frame: state.frames, text: s });
                }
            },
        };
    };
    g.Font.ALIGN_LEFT = 0;
    g.Font.ALIGN_CENTER = 1;
    g.Font.ALIGN_RIGHT = 2;

    g.Sound = {
        setVolume(_vol) {},
        Sfx(sfxPath) {
            state.sfxLoaded.push(sfxPath);
            return {
                play(_ch) {
                    state.sfxPlayed.push(sfxPath);
                },
            };
        },
    };

    let currentMask = 0;
    const pad0 = {
        lx: 0,
        ly: 0,
        rx: 0,
        ry: 0,
        update() {
            const raw = padScript[state.frames];
            currentMask = typeof raw === "number" ? raw : 0;
        },
        justPressed(btn) {
            return (currentMask & btn) !== 0;
        },
        pressed(btn) {
            return (currentMask & btn) !== 0;
        },
    };

    g.Pads = {
        CROSS: 1 << 0,
        CIRCLE: 1 << 1,
        SQUARE: 1 << 2,
        TRIANGLE: 1 << 3,
        L1: 1 << 4,
        R1: 1 << 5,
        L2: 1 << 6,
        R2: 1 << 7,
        SELECT: 1 << 8,
        START: 1 << 9,
        LEFT: 1 << 10,
        RIGHT: 1 << 11,
        UP: 1 << 12,
        DOWN: 1 << 13,
        get(_port) {
            return pad0;
        },
    };

    g.IOP = {
        loadDefaultModule(_name) {},
        loadModule(_name) {},
    };

    g.System = {
        getMCInfo(_slot) {
            return { type: 2, free: 1024 };
        },
    };

    g.os = {
        mkdir(_dirPath) {
            return 0;
        },
        stat(filePath) {
            return state.files[filePath] !== undefined ? [{ size: state.files[filePath].length }, 0] : [null, -1];
        },
    };

    g.std = {
        open(filePath, mode, _errObj) {
            if (typeof mode === "string" && mode.startsWith("w")) {
                let buf = "";
                return {
                    puts(txt) {
                        buf += String(txt);
                    },
                    flush() {},
                    close() {
                        state.files[filePath] = buf;
                        state.saveWrites.push(filePath);
                    },
                    readAsString() {
                        return buf;
                    },
                };
            }
            const existing = state.files[filePath];
            if (existing === undefined) return null;
            return {
                readAsString() {
                    return existing;
                },
                puts() {},
                flush() {},
                close() {},
            };
        },
    };
})();
