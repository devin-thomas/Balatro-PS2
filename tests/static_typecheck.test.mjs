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

test("tsconfig.ps2.json rejects browser DOM globals (e.g. document)", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "balatro-ps2-nodom-"));
    try {
        const fixturePath = path.join(tmpDir, "dom_leak.js");
        const ps2CfgPath = path.join(tmpDir, "tsconfig.ps2.test.json");
        const webCfgPath = path.join(tmpDir, "tsconfig.web.test.json");
        fs.writeFileSync(fixturePath, 'export function leak() {\n    document.title = "x";\n}\n', "utf8");
        fs.writeFileSync(
            ps2CfgPath,
            JSON.stringify({
                extends: path.join(REPO_ROOT, "tsconfig.ps2.json").replace(/\\/g, "/"),
                files: [fixturePath.replace(/\\/g, "/")],
                include: [],
                exclude: [],
            }),
            "utf8"
        );
        fs.writeFileSync(
            webCfgPath,
            JSON.stringify({
                extends: path.join(REPO_ROOT, "tsconfig.web.json").replace(/\\/g, "/"),
                files: [fixturePath.replace(/\\/g, "/")],
                include: [],
                exclude: [],
            }),
            "utf8"
        );
        const tscBin = path.join(REPO_ROOT, "node_modules", "typescript", "bin", "tsc");
        const ps2Res = spawnSync(process.execPath, [tscBin, "-p", ps2CfgPath], { encoding: "utf8" });
        assert.notEqual(ps2Res.status, 0, "Expected tsconfig.ps2.json to reject DOM global 'document'");
        assert.match(ps2Res.stdout + ps2Res.stderr, /TS2584|TS2304|Cannot find name 'document'/);

        const webRes = spawnSync(process.execPath, [tscBin, "-p", webCfgPath], { encoding: "utf8" });
        assert.equal(webRes.status, 0, `Expected tsconfig.web.json to allow DOM globals: ${webRes.stdout}`);
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});
