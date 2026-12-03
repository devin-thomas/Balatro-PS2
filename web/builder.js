import { buildPs2IsoImage } from "./iso9660.js";
import { extractZipPayload, generateBalatroDataJs } from "./builder_data.js";
import { buildAllTexturesInBrowser } from "./builder_textures.js";
import { encodePcmToAdpBytes, buildAllSoundsInBrowser } from "./builder_audio.js";

export {
    extractZipPayload,
    generateBalatroDataJs,
    buildAllTexturesInBrowser,
    encodePcmToAdpBytes,
    buildAllSoundsInBrowser,
};

/**
 * @typedef {object} PipelineFileEntry
 * @property {string} path
 * @property {Uint8Array} data
 */

/**
 * @typedef {object} BrowserIsoCallbacks
 * @property {(stageNum: number, ratio: number, message: string) => void} onStage
 * @property {(name: string, sourceCanvas: HTMLCanvasElement) => void} [onPreview]
 */

/**
 * Parses the boot ELF filename from `SYSTEM.CNF` (`BOOT2 = cdrom0:\...;1`).
 * @param {Uint8Array} cnfBytes
 * @returns {string}
 */
function parseBootElfName(cnfBytes) {
    const cnfText = new TextDecoder("utf-8").decode(cnfBytes);
    const match = /BOOT2\s*=\s*cdrom0:\\([^;\r\n]+)/i.exec(cnfText);
    return match ? match[1].trim().toUpperCase() : "BLTR_001.00";
}

/**
 * Fetches a binary runtime asset from the served repository root.
 * @param {string} relUrl
 * @returns {Promise<Uint8Array>}
 */
async function fetchRepoBinary(relUrl) {
    const res = await fetch(relUrl);
    if (!res.ok) throw new Error(`Failed to load repository asset: ${relUrl}`);
    return new Uint8Array(await res.arrayBuffer());
}

/**
 * Runs the full client-side PS2 ISO creation pipeline from a selected `Balatro.exe` / `.love` / `.zip`.
 * @param {Blob} fileBlob
 * @param {BrowserIsoCallbacks} callbacks
 * @returns {Promise<Uint8Array>}
 */
export async function runBrowserIsoPipeline(fileBlob, callbacks) {
    const { onStage, onPreview } = callbacks;

    onStage(1, 0.08, "Reading Balatro.exe and locating embedded LOVE archive...");
    const rawAb = await fileBlob.arrayBuffer();
    const zipSlice = extractZipPayload(rawAb);
    const zip = await JSZip.loadAsync(zipSlice);

    const gameEntry = zip.file("game.lua");
    const jokersEntry = zip.file("resources/textures/1x/Jokers.png");
    const fontEntry = zip.file("resources/fonts/m6x11plus.ttf");
    const enEntry = zip.file("localization/en-us.lua");
    if (!gameEntry || !jokersEntry || !fontEntry || !enEntry) {
        throw new Error("The selected file does not appear to be a valid copy of Balatro.exe.");
    }

    onStage(1, 0.16, "Loading PlayStation 2 runtime (AthenaEnv MIPS R5900)...");
    const [elfBytes, iniBytes, cnfBytes, padsBytes, mainJsBytes, fontBytes] = await Promise.all([
        fetchRepoBinary("./runtime/athena.elf"),
        fetchRepoBinary("./runtime/athena.ini"),
        fetchRepoBinary("./runtime/SYSTEM.CNF"),
        fetchRepoBinary("./runtime/pads_sheet.png"),
        fetchRepoBinary("./src/main.js"),
        fontEntry.async("uint8array"),
    ]);

    const bootElfName = parseBootElfName(cnfBytes);

    onStage(2, 0.26, "Extracting game.lua and English localization tables...");
    const [enText, gameLua] = await Promise.all([enEntry.async("string"), gameEntry.async("string")]);
    const dataJsStr = generateBalatroDataJs(enText, gameLua);
    const dataJsBytes = new TextEncoder().encode(dataJsStr);

    onStage(3, 0.42, "Optimizing card atlases for GS VRAM (512x512) and synthesizing shader...");
    const texEntries = await buildAllTexturesInBrowser(zip, onPreview);

    onStage(4, 0.58, "Converting sound effects and music to SPU2 Hardware ADPCM (.adp)...");
    const sndEntries = await buildAllSoundsInBrowser(zip, (ratio, sfxName) => {
        onStage(4, 0.58 + ratio * 0.3, `Encoding SPU2 ADPCM audio: ${sfxName}`);
    });

    onStage(5, 0.92, "Mastering PlayStation 2 disc image (ISO-9660 + Joliet + RockRidge)...");
    /** @type {PipelineFileEntry[]} */
    const allFiles = [
        { path: bootElfName, data: elfBytes },
        { path: "athena.ini", data: iniBytes },
        { path: "SYSTEM.CNF", data: cnfBytes },
        { path: "main.js", data: mainJsBytes },
        { path: "balatro_data.js", data: dataJsBytes },
        { path: "fonts/m6x11plus.ttf", data: fontBytes },
        { path: "textures/pads_sheet.png", data: padsBytes },
        ...texEntries,
        ...sndEntries,
    ];

    const isoUint8 = buildPs2IsoImage(allFiles);
    onStage(5, 1.0, `ISO built successfully (${Math.round(isoUint8.byteLength / 1024)} KB)!`);
    return isoUint8;
}
