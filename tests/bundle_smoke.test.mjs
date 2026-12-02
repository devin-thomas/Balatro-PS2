// QuickJS smoke test for the shipped single-file bundle src/main.js.
// Uses quickjs-emscripten 0.32.0 (QuickJS WASM build, upstream QuickJS ~2024-01/quickjs-ng).
// AthenaEnv (runtime/athena.elf) embeds QuickJS with MIPS R5900 BigNum + PS2 GS/SPU2/Pad/MC bindings.
// The static BigInt scan + globalThis.BigInt removal bridge the difference between WASM QuickJS and AthenaEnv's no-BigInt rule.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getQuickJS } from "quickjs-emscripten";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const MAIN_JS_PATH = path.join(ROOT, "src/main.js");
const STUBS_PATH = path.join(__dirname, "smoke/athena-stubs.js");
const DATA_FIXTURE_PATH = path.join(__dirname, "smoke/balatro_data.fixture.js");

const PAD = {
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
};

/**
 * Strip comments and string literals from JS source to scan code tokens safely.
 * @param {string} src
 * @returns {string}
 */
function stripStringsAndComments(src) {
    return src.replace(
        /\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`/g,
        " "
    );
}

/**
 * Assert that QuickJS bundle source contains no BigInt syntax or BigInt() calls.
 * @param {string} bundleCode
 * @returns {void}
 */
function assertNoBigIntInBundle(bundleCode) {
    const codeOnly = stripStringsAndComments(bundleCode);
    const literalMatch = /\b(?:0[xXoObB][0-9a-fA-F_]+|\d[\d_]*)n\b/.exec(codeOnly);
    assert.equal(literalMatch, null, `Forbidden BigInt literal found in bundle: ${literalMatch?.[0]}`);
    const callMatch = /\bBigInt\s*\(/.exec(codeOnly);
    assert.equal(callMatch, null, `Forbidden BigInt() call found in bundle: ${callMatch?.[0]}`);
}

/**
 * Execute a QuickJS bundle string with Athena stubs and a scripted pad sequence.
 * @param {string} bundleCode
 * @param {{ maxFrames?: number, padScript?: Record<number, number>, seed?: string }} [opts]
 * @returns {Promise<{ frames: number, clearCount: number, rectCount: number, imageDraws: number, sfxPlayed: string[], saveWrites: string[], seenTexts: Record<string, boolean>, textTimeline: Array<{ frame: number, text: string }> }>}
 */
async function runBundleInQuickJs(bundleCode, opts = {}) {
    assertNoBigIntInBundle(bundleCode);

    const stubCode = fs.readFileSync(STUBS_PATH, "utf8");
    const dataCode = fs.readFileSync(DATA_FIXTURE_PATH, "utf8");
    const QuickJS = await getQuickJS();
    const rt = QuickJS.newRuntime();
    rt.setMemoryLimit(64 * 1024 * 1024);
    rt.setMaxStackSize(2 * 1024 * 1024);

    rt.setModuleLoader((moduleName) => {
        if (moduleName === "balatro_data.js") {
            return dataCode;
        }
        return { error: new Error(`Unexpected module import in bundle: ${moduleName}`) };
    });

    const ctx = rt.newContext();
    try {
        const cfgJson = JSON.stringify({
            maxFrames: opts.maxFrames ?? 320,
            padScript: opts.padScript ?? {},
            seed: opts.seed ?? "9SSSW3UX",
        });
        const cfgRes = ctx.evalCode(`globalThis.__SMOKE_CONFIG__ = ${cfgJson};`, "smoke-config.js");
        ctx.unwrapResult(cfgRes).dispose();

        const stubRes = ctx.evalCode(stubCode, "athena-stubs.js");
        ctx.unwrapResult(stubRes).dispose();

        const mainRes = ctx.evalCode(bundleCode, "src/main.js", { type: "module" });
        if (mainRes.error) {
            const errObj = ctx.dump(mainRes.error);
            mainRes.error.dispose();
            const msg =
                typeof errObj === "object" && errObj !== null && "message" in errObj
                    ? String(errObj.message)
                    : String(errObj);
            if (!msg.includes("__SMOKE_MAX_FRAMES__")) {
                const stack =
                    typeof errObj === "object" && errObj !== null && "stack" in errObj ? String(errObj.stack) : "";
                throw new Error(`QuickJS bundle error: ${msg}${stack ? "\n" + stack : ""}`);
            }
        } else {
            mainRes.value.dispose();
        }

        const stateRes = ctx.evalCode("JSON.stringify(globalThis.__SMOKE_STATE__)", "read-smoke-state.js");
        const stateHandle = ctx.unwrapResult(stateRes);
        const stateJson = ctx.getString(stateHandle);
        stateHandle.dispose();
        return JSON.parse(stateJson);
    } finally {
        ctx.dispose();
        rt.dispose();
    }
}

test("src/main.js boots in QuickJS, renders 300+ frames, and advances through blind, play, shop, and next blind", async () => {
    const bundleCode = fs.readFileSync(MAIN_JS_PATH, "utf8");

    // Seed 9SSSW3UX deals Four of a Kind in slots 0..4 (420 chips, clears Small Blind 300 in 1 hand).
    /** @type {Record<number, number>} */
    const padScript = {
        5: PAD.CROSS, // Title -> New Run
        10: PAD.START, // New Run -> Start Run (BLIND_SELECT, Small Blind)
        15: PAD.CROSS, // Select Small Blind -> PLAYING
        20: PAD.CROSS, // Select card 0
        21: PAD.RIGHT,
        22: PAD.CROSS, // Select card 1
        23: PAD.RIGHT,
        24: PAD.CROSS, // Select card 2
        25: PAD.RIGHT,
        26: PAD.CROSS, // Select card 3
        27: PAD.RIGHT,
        28: PAD.CROSS, // Select card 4
        32: PAD.SQUARE, // Play selected hand -> scoring animation (~140-180 frames) -> ROUND_EVAL
        250: PAD.CROSS, // Cash Out -> SHOP
        270: PAD.TRIANGLE, // Leave Shop -> BLIND_SELECT (Big Blind)
    };

    const state = await runBundleInQuickJs(bundleCode, { maxFrames: 320, padScript, seed: "9SSSW3UX" });

    assert.equal(state.frames, 320, "Expected main loop to run all 320 frames");
    assert.ok(state.clearCount >= 320, "Expected Screen.clear on every frame");
    assert.ok(state.rectCount > 0, "Expected Draw.rect calls during UI rendering");
    assert.ok(state.imageDraws > 0, "Expected Image.draw calls during UI rendering");
    assert.ok(state.sfxPlayed.length > 0, "Expected sound effects/BGM to trigger");

    const seen = Object.keys(state.seenTexts);
    assert.ok(seen.includes("PLAYSTATION 2 EDITION  |  PS2"), "Expected Title screen text");
    assert.ok(seen.includes("NEW RUN"), "Expected NEW RUN screen");
    assert.ok(seen.includes("SELECT YOUR BLIND"), "Expected BLIND_SELECT screen");
    assert.ok(seen.includes("Small Blind"), "Expected Small Blind in BLIND_SELECT");
    assert.ok(seen.includes("Four of a Kind  (Lv.1)"), "Expected Four of a Kind played hand on table");
    assert.ok(seen.includes("Small Blind DEFEATED!"), "Expected Small Blind DEFEATED! in ROUND_EVAL");
    assert.ok(seen.includes("SHOP"), "Expected SHOP screen");
    assert.ok(seen.includes("DEFEATED"), "Expected Small Blind marked DEFEATED upon returning to BLIND_SELECT");
});

test("QuickJS smoke harness rejects BigInt literals, missing bundle modules, and draw exceptions", async () => {
    const bundleCode = fs.readFileSync(MAIN_JS_PATH, "utf8");

    await assert.rejects(
        () => runBundleInQuickJs(`${bundleCode}\nconst badBigInt = 1n;\n`, { maxFrames: 5 }),
        /Forbidden BigInt literal/
    );

    const missingStakesBundle = bundleCode.replace(
        /\/\/ ---- src\/engine\/stakes\.js ----[\s\S]*?(?=\/\/ ---- src\/engine\/)/,
        ""
    );
    await assert.rejects(
        () =>
            runBundleInQuickJs(missingStakesBundle, {
                maxFrames: 15,
                padScript: { 5: PAD.CROSS, 10: PAD.START },
            }),
        /getStakeModifiers'? is not defined|ReferenceError/
    );

    const brokenDrawBundle = bundleCode.replace(
        "function drawTitleScreen() {",
        'function drawTitleScreen() {\n    throw new Error("Injected draw failure");'
    );
    await assert.rejects(() => runBundleInQuickJs(brokenDrawBundle, { maxFrames: 10 }), /Injected draw failure/);
});
