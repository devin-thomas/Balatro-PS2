// Bundles Balatro-PS2 modular ES source (src/engine/* + src/ui/* + src/entry.js)
// into a single AthenaEnv QuickJS-compatible src/main.js with only "balatro_data.js" imported.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const FILES = [
    "src/engine/rng.js",
    "src/engine/items_data.js",
    "src/engine/cards.js",
    "src/engine/stakes.js",
    "src/engine/decks.js",
    "src/engine/blinds.js",
    "src/engine/handeval.js",
    "src/engine/jokers.js",
    "src/engine/scoring.js",
    "src/engine/pools.js",
    "src/engine/consumables.js",
    "src/engine/shop.js",
    "src/engine/challenges.js",
    "src/engine/profile.js",
    "src/engine/run.js",
    "src/ui/renderer.js",
    "src/ui/menus.js",
    "src/ui/screens.js",
    "src/entry.js",
];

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

function stripModuleSyntax(source, relPath) {
    // Normalize CRLF -> LF
    let src = source.replace(/\r\n/g, "\n");

    // Remove multi-line or single-line import blocks at statement level:
    //   import ... from "...";
    //   import "...";
    src = src.replace(/^import\s[\s\S]*?from\s+["'][^"']+["'];?\s*\n?/gm, "");
    src = src.replace(/^import\s+["'][^"']+["'];?\s*\n?/gm, "");

    // Remove re-export blocks like: export { ... }; or export { ... } from "...";
    src = src.replace(/^export\s*\{[\s\S]*?\}(?:\s*from\s+["'][^"']+["'])?;?\s*\n?/gm, "");

    // Strip leading `export ` keyword on declarations
    src = src.replace(/^export\s+(?=(?:function|async\s+function|const|let|var|class)\b)/gm, "");
    src = src.replace(/^export\s+default\s+/gm, "");

    // Convert large JSON literal tables in items_data.js to JSON.parse(...) so QuickJS never truncates
    if (relPath === "src/engine/items_data.js") {
        src = src.replace(
            /^const\s+([A-Z0-9_]+)\s*=\s*(\[[\s\S]*?\n\]|\{[\s\S]*?\n\});/gm,
            (full, varName, jsonLit) => {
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
        .filter(ln => {
            const t = ln.trim();
            return t.length > 0 && !t.startsWith("//");
        })
        .join("\n");

    return `// ---- ${relPath} ----\n${src.trim()}\n`;
}

function checkDuplicateTopLevelDecls(bundled) {
    const seen = new Map();
    const duplicates = [];
    const lines = bundled.split("\n");
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const m = line.match(/^(?:async\s+function|function|const|let|var|class)\s+([A-Za-z0-9_$]+)\b/);
        if (m) {
            const name = m[1];
            if (seen.has(name)) {
                duplicates.push(`${name} (lines ${seen.get(name)} and ${i + 1})`);
            } else {
                seen.set(name, i + 1);
            }
        }
    }
    if (duplicates.length > 0) {
        throw new Error("Duplicate top-level declarations in bundled src/main.js:\n  " + duplicates.join("\n  "));
    }
}

function main() {
    const parts = [
        "// GENERATED FILE — DO NOT EDIT DIRECTLY. Edit src/engine/*, src/ui/*, src/entry.js and run `node scripts/bundle.mjs`.",
        EXTERNAL_HEADER,
        "",
    ];

    for (const rel of FILES) {
        const full = path.join(ROOT, rel);
        const raw = fs.readFileSync(full, "utf8");
        parts.push(stripModuleSyntax(raw, rel));
    }

    const out = parts.join("\n");
    checkDuplicateTopLevelDecls(out);

    const outPath = path.join(ROOT, "src/main.js");
    fs.writeFileSync(outPath, out, "utf8");
    console.log(`Bundled ${FILES.length} modules -> ${outPath} (${Buffer.byteLength(out, "utf8")} bytes)`);
}

main();
