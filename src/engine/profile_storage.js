// PS2 Memory Card / AthenaEnv save persistence for player profiles and settings.

import { SAVE_PATHS, createDefaultSaveData, normalizeSaveData } from "./profile_core.js";

/** @typedef {import("./contracts.js").SaveData} SaveData */

// =========================================================================
// PS2 Memory Card / AthenaEnv Persistence
// =========================================================================

/** @typedef {{ loadFile?: (p: string) => string | null, open?: (p: string, m: string, err?: { errno?: number }) => { readAsString?: () => string | null, puts: (s: string) => void, flush?: () => void, close?: () => void } | null }} StdDynamic */

/** @type {string} */
let lastSaveStatus = "RAM";

/**
 * @returns {string}
 */
export function getLastSaveStatus() {
    return lastSaveStatus;
}

let mcDriversAttempted = false;

/**
 * @returns {void}
 */
function ensureMemoryCardDrivers() {
    if (mcDriversAttempted) return;
    mcDriversAttempted = true;
    if (typeof IOP !== "undefined" && IOP) {
        const iopDyn = /** @type {{ loadModule?: (name: string) => unknown }} */ (/** @type {unknown} */ (IOP));
        if (typeof iopDyn.loadModule === "function") {
            const mods = ["sio2man", "mcman", "mcserv"];
            for (let i = 0; i < mods.length; i++) {
                try {
                    iopDyn.loadModule(mods[i]);
                } catch (_e) {
                    // Module may already be loaded by athena.ini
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

/**
 * @param {string} path
 * @returns {string | null}
 */
function tryReadFileStd(path) {
    if (typeof std === "undefined" || !std) return null;
    const stdDyn = /** @type {StdDynamic} */ (/** @type {unknown} */ (std));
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

/**
 * @param {string} path
 * @returns {number | null}
 */
function ensureDirForFile(path) {
    if (typeof os === "undefined" || !os || typeof os.mkdir !== "function") return null;
    const slash = path.lastIndexOf("/");
    /** @type {number | null} */
    let mkRes = null;
    if (slash > 0) {
        try {
            mkRes = os.mkdir(path.slice(0, slash));
        } catch (_e) {}
    }
    return mkRes;
}

/**
 * @param {string} path
 * @param {string} content
 * @param {string[]} [diagErrOut]
 * @returns {boolean}
 */
function tryWriteFileStd(path, content, diagErrOut) {
    if (typeof std === "undefined" || !std) return false;
    const stdDyn = /** @type {StdDynamic} */ (/** @type {unknown} */ (std));
    if (typeof stdDyn.open !== "function") return false;
    try {
        const mkRes = ensureDirForFile(path);
        /** @type {{ errno?: number }} */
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

/**
 * @returns {SaveData}
 */
export function loadSaveData() {
    ensureMemoryCardDrivers();
    for (let i = 0; i < SAVE_PATHS.length; i++) {
        const path = SAVE_PATHS[i];
        const raw = tryReadFileStd(path);
        if (raw) {
            try {
                const parsed = /** @type {unknown} */ (JSON.parse(raw));
                lastSaveStatus = i < 2 ? "MC0" : "MC1";
                return normalizeSaveData(parsed);
            } catch (_e) {
                // Corrupt file; continue probing
            }
        }
    }
    // No existing save found; write default save directly to probe mc0:/mc1: cleanly
    const defSave = createDefaultSaveData();
    /** @type {string[]} */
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

/**
 * @param {SaveData | null | undefined} saveData
 * @returns {boolean}
 */
export function persistSaveData(saveData) {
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
