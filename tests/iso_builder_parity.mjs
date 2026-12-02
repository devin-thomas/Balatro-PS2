// End-to-end parity test comparing the Python CLI ISO builder (tools/build_iso.py)
// and the Web Browser ISO builder (web/builder.js + web/iso9660.js) on a synthetic
// BYOG-clean fixture (tests/fixtures/mini.love).
//
// Documented intended differences (see tests/python/compare_isos.py for tolerances):
// 1. ISO sector layout & timestamps: pycdlib vs web/iso9660.js emit different volume
//    timestamps and file LBA ordering, so we compare ps2_summary + extracted file trees
//    rather than raw ISO byte hashes.
// 2. Texture resampling & CLUT8 quantization: Python uses Pillow (Lanczos + FASTOCTREE)
//    while Web uses Canvas 2D (imageSmoothingQuality="high" + bucket quantization), so
//    multi-color gradients (jokers.png) and procedural swirl (bg_swirl.png) allow a small
//    mean absolute RGBA tolerance while requiring exact dimensions, 8-bit indexed PLTE+tRNS,
//    and Glass soft-alpha preservation.
// 3. Ogg Vorbis decoding & resampling: Python uses ffmpeg while Web uses Chromium
//    WebAudio (decodeAudioData + OfflineAudioContext), so encoded .adp sample lengths and
//    RMS amplitudes are compared within Vorbis-resampler tolerances while APCM headers,
//    loop flags, pitch, and silence.adp must match exactly.

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { launchBrowser, openPage, serveFolder } from "@uppercut-labs/browser-qa-harness";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const FIXTURE_LOVE = path.join(__dirname, "fixtures/mini.love");
const COMPARE_SCRIPT = path.join(__dirname, "python/compare_isos.py");

/**
 * Run the Python and Web ISO builders on tests/fixtures/mini.love and compare outputs.
 * @returns {Promise<void>}
 */
async function main() {
    assert.ok(fs.existsSync(FIXTURE_LOVE), `Missing synthetic fixture: ${FIXTURE_LOVE}`);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "balatro-ps2-parity-"));
    const pyIsoPath = path.join(tmpDir, "py.iso");
    const pyDiscDir = path.join(tmpDir, "py_disc");
    const webIsoPath = path.join(tmpDir, "web.iso");

    try {
        const pyBuild = spawnSync(
            "py",
            [
                "-c",
                "import sys; sys.path.insert(0, 'tools'); from pathlib import Path; import build_iso; build_iso.build_iso(build_iso.BuildOptions(source=Path(sys.argv[1]), output=Path(sys.argv[2]), disc_dir=Path(sys.argv[3]), inject_logo=False, verify=True))",
                FIXTURE_LOVE,
                pyIsoPath,
                pyDiscDir,
            ],
            { cwd: ROOT, encoding: "utf8" }
        );
        assert.equal(
            pyBuild.status,
            0,
            `Python build_iso.py failed (exit ${pyBuild.status}):\n${pyBuild.stdout}\n${pyBuild.stderr}`
        );

        const loveBytes = fs.readFileSync(FIXTURE_LOVE);
        const server = await serveFolder(ROOT, { requireIndex: true });
        const { browser } = await launchBrowser();
        try {
            const opened = await openPage(browser, { width: 1280, height: 800 });
            try {
                const { page, errors, failedRequests } = opened;
                await page.goto(server.url, { waitUntil: "load" });
                const isoArr = await page.evaluate(
                    async ({ byteArr, builderUrl }) => {
                        /** @type {typeof import("../web/builder.js")} */
                        const mod = await import(builderUrl);
                        const blob = new Blob([new Uint8Array(byteArr)], { type: "application/zip" });
                        const isoU8 = await mod.runBrowserIsoPipeline(blob, {
                            onStage() {},
                            onPreview() {},
                        });
                        return Array.from(isoU8);
                    },
                    { byteArr: Array.from(loveBytes), builderUrl: "/web/builder.js" }
                );
                assert.deepEqual(failedRequests, [], `Web builder failed requests: ${failedRequests.join("; ")}`);
                assert.deepEqual(errors, [], `Web builder page errors: ${errors.join("; ")}`);
                fs.writeFileSync(webIsoPath, Buffer.from(isoArr));
            } finally {
                await opened.context.close();
            }
        } finally {
            await browser.close();
            await server.close();
        }

        const cmp = spawnSync("py", [COMPARE_SCRIPT, pyIsoPath, webIsoPath], { cwd: ROOT, encoding: "utf8" });
        assert.equal(cmp.status, 0, `ISO parity comparison failed:\n${cmp.stdout}\n${cmp.stderr}`);
        console.log(cmp.stdout.trim());
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
}

await main();
