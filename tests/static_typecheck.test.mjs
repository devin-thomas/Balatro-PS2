import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

test("tsc checkJs rejects unhandled union variant passed to assertNever (JS007/JS027)", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "balatro-ps2-tsc-"));
    try {
        const contractsPath = path.join(REPO_ROOT, "src", "engine", "contracts.js").replace(/\\/g, "/");
        const fixturePath = path.join(tmpDir, "neg_exhaustive.js");
        fs.writeFileSync(
            fixturePath,
            `import { assertNever } from "${contractsPath}";\n` +
                `/** @param {"foil" | "holo"} edition @returns {string} */\n` +
                `export function badLabel(edition) {\n` +
                `    if (edition === "foil") return "Foil";\n` +
                `    return assertNever(edition);\n` +
                `}\n`,
            "utf8"
        );
        const tscBin = path.join(REPO_ROOT, "node_modules", "typescript", "bin", "tsc");
        const res = spawnSync(
            process.execPath,
            [
                tscBin,
                "--allowJs",
                "--checkJs",
                "--noEmit",
                "--strict",
                "--target",
                "ES2022",
                "--module",
                "ESNext",
                fixturePath,
            ],
            { encoding: "utf8" }
        );
        assert.notEqual(res.status, 0, "Expected tsc to reject incomplete union handling");
        assert.match(res.stdout + res.stderr, /TS2345|not assignable to parameter of type 'never'/);
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});
