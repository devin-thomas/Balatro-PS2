// Bundles Balatro-PS2 modular ES source (src/engine/* + src/ui/* + src/entry.js)
// into a single AthenaEnv QuickJS-compatible src/main.js with only "balatro_data.js" imported.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** @type {string} */
const __filename = fileURLToPath(import.meta.url);
/** @type {string} */
const __dirname = path.dirname(__filename);
/** @type {string} */
const ROOT = path.resolve(__dirname, "..");

/** @type {readonly string[]} */
const FILES = [
    "src/engine/contracts.js",
    "src/engine/rng.js",
    "src/engine/items_data.js",
    "src/engine/cards.js",
    "src/engine/stakes.js",
    "src/engine/decks.js",
    "src/engine/blinds.js",
    "src/engine/handeval.js",
    "src/engine/jokers/common.js",
    "src/engine/jokers/card_hooks.js",
    "src/engine/jokers/area_hooks.js",
    "src/engine/jokers/lifecycle_hooks.js",
    "src/engine/scoring.js",
    "src/engine/pools.js",
    "src/engine/consumables.js",
    "src/engine/shop_tags.js",
    "src/engine/shop.js",
    "src/engine/challenges.js",
    "src/engine/profile_core.js",
    "src/engine/profile_storage.js",
    "src/engine/run_joker_state.js",
    "src/engine/run_round.js",
    "src/engine/run.js",
    "src/ui/renderer_core.js",
    "src/ui/renderer_primitives.js",
    "src/ui/renderer_sprites.js",
    "src/ui/menus/title_profile.js",
    "src/ui/menus/new_run.js",
    "src/ui/menus/options_collection.js",
    "src/ui/screens/shared_hud.js",
    "src/ui/screens/blind_select.js",
    "src/ui/screens/table.js",
    "src/ui/screens/round_eval.js",
    "src/ui/screens/shop.js",
    "src/ui/screens/pack_open.js",
    "src/ui/screens/modals.js",
    "src/ui/screens/end_screen.js",
    "src/entry.js",
];

/** @type {string} */
const EXTERNAL_HEADER = `import {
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
} from "balatro_data.js";`;

/**
 * Strip ES module syntax, JSDoc blocks, and pure comment lines for single-file QuickJS bundling.
 * @param {string} source
 * @param {string} relPath
 * @returns {string}
 */
function stripModuleSyntax(source, relPath) {
    // Normalize CRLF -> LF
    let src = source.replace(/\r\n/g, "\n");

    // Strip standalone JSDoc / block comment blocks and inline JSDoc type casts before checking declarations
    src = src.replace(/^[ \t]*\/\*[\s\S]*?\*\/[ \t]*\n?/gm, "");
    src = src.replace(/\/\*\*\s*@(?:type|param|returns|typedef|template)\b[\s\S]*?\*\/\s*/g, "");

    // Remove multi-line or single-line import blocks at statement level:
    //   import ... from "...";
    //   import "...";
    src = src.replace(/^import\s[\s\S]*?from\s+["'][^"']+["'];?\s*\n?/gm, "");
    src = src.replace(/^import\s+["'][^"']+["'];?\s*\n?/gm, "");

    // Remove re-export blocks like: export {}; export { ... }; export { ... } from "..."; or export * from "...";
    src = src.replace(/^export\s*\{[\s\S]*?\}(?:\s*from\s+["'][^"']+["'])?;?\s*\n?/gm, "");
    src = src.replace(/^export\s+\*(?:\s+as\s+[A-Za-z0-9_$]+)?\s+from\s+["'][^"']+["'];?\s*\n?/gm, "");

    // Strip leading `export ` keyword on declarations
    src = src.replace(/^export\s+(?=(?:function|async\s+function|const|let|var|class)\b)/gm, "");
    src = src.replace(/^export\s+default\s+/gm, "");

    // Convert large JSON literal tables in items_data.js to JSON.parse(...) so QuickJS never truncates
    if (relPath === "src/engine/items_data.js") {
        src = src.replace(
            /^const\s+([A-Z0-9_]+)\s*=\s*(\[[\s\S]*?\n\]|\{[\s\S]*?\n\});/gm,
            (/** @type {string} */ full, /** @type {string} */ varName, /** @type {string} */ jsonLit) => {
                try {
                    const parsed = JSON.parse(jsonLit);
                    return `const ${varName} = JSON.parse(${JSON.stringify(JSON.stringify(parsed))});`;
                } catch (_e) {
                    return full;
                }
            }
        );
    }

    // Strip pure comment-only lines, preserve indentation so checkDuplicateTopLevelDecls stays accurate
    src = src
        .split("\n")
        .filter((/** @type {string} */ ln) => {
            const t = ln.trim();
            return t.length > 0 && !t.startsWith("//");
        })
        .join("\n");

    const trimmed = src.trim();
    if (trimmed.length === 0) {
        return "";
    }
    return `// ---- ${relPath} ----\n${trimmed}\n`;
}

/**
 * Verify that bundling multiple modules produced no colliding top-level declarations.
 * @param {string} bundled
 * @returns {void}
 */
function checkDuplicateTopLevelDecls(bundled) {
    /** @type {Map<string, number>} */
    const seen = new Map();
    /** @type {string[]} */
    const duplicates = [];
    const lines = bundled.split("\n");
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const m = line.match(/^(?:async\s+function|function|const|let|var|class)\s+([A-Za-z0-9_$]+)\b/);
        if (m) {
            const name = m[1];
            const prevLine = seen.get(name);
            if (prevLine !== undefined) {
                duplicates.push(`${name} (lines ${prevLine} and ${i + 1})`);
            } else {
                seen.set(name, i + 1);
            }
        }
    }
    if (duplicates.length > 0) {
        throw new Error("Duplicate top-level declarations in bundled src/main.js:\n  " + duplicates.join("\n  "));
    }
}

/**
 * Build the single-file QuickJS bundle string deterministically with LF line endings.
 * @returns {{ out: string, bundledCount: number }}
 */
export function buildBundleString() {
    /** @type {string[]} */
    const parts = [
        "// GENERATED FILE — DO NOT EDIT DIRECTLY. Edit src/engine/*, src/ui/*, src/entry.js and run `node scripts/bundle.mjs`.",
        EXTERNAL_HEADER,
        "",
    ];

    let bundledCount = 0;
    for (const rel of FILES) {
        const full = path.join(ROOT, rel);
        if (rel === "src/engine/contracts.js" && !fs.existsSync(full)) {
            continue;
        }
        const raw = fs.readFileSync(full, "utf8");
        const stripped = stripModuleSyntax(raw, rel);
        if (stripped.length > 0) {
            parts.push(stripped);
            bundledCount++;
        }
    }

    const out = parts.join("\n").replace(/\r\n/g, "\n").replace(/\n*$/, "\n");
    checkDuplicateTopLevelDecls(out);
    return { out, bundledCount };
}

/**
 * Build or check the single-file QuickJS bundle at src/main.js.
 * @returns {void}
 */
function main() {
    const checkMode = process.argv.includes("--check");
    const { out, bundledCount } = buildBundleString();
    const outPath = path.join(ROOT, "src/main.js");

    if (checkMode) {
        const expectedBuf = Buffer.from(out, "utf8");
        const actualBuf = fs.existsSync(outPath) ? fs.readFileSync(outPath) : null;
        if (!actualBuf || !actualBuf.equals(expectedBuf)) {
            console.error("src/main.js is stale; run npm run bundle");
            process.exitCode = 1;
            return;
        }
        console.log(`Bundle up to date (${bundledCount} modules, ${expectedBuf.byteLength} bytes).`);
        return;
    }

    fs.writeFileSync(outPath, out, "utf8");
    console.log(`Bundled ${bundledCount} modules -> ${outPath} (${Buffer.byteLength(out, "utf8")} bytes)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
    main();
}
