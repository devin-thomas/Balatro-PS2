/** @typedef {import("./builder.js").PipelineFileEntry} PipelineFileEntry */

/**
 * Encodes 16-bit signed mono PCM samples into PS2 SPU2 ADPCM `.adp` format.
 * @param {Int32Array} pcmInt32
 * @param {number} sr
 * @param {boolean} [loop=false]
 * @returns {Uint8Array}
 */
export function encodePcmToAdpBytes(pcmInt32, sr, loop = false) {
    const blockGroup = 28 * 4;
    const rem = pcmInt32.length % blockGroup;
    let pcm = pcmInt32;
    if (rem !== 0) {
        pcm = new Int32Array(pcmInt32.length + (blockGroup - rem));
        pcm.set(pcmInt32);
    }
    const numBlocks = pcm.length / 28;
    const pitch = Math.floor((sr * 4096) / 48000);
    const extraTerms = loop ? 0 : 4;
    const totalChunks = numBlocks + extraTerms;
    const out = new Uint8Array(16 + totalChunks * 16);
    const view = new DataView(out.buffer);

    out[0] = 0x41;
    out[1] = 0x50;
    out[2] = 0x43;
    out[3] = 0x4d;
    out[4] = 1;
    out[5] = loop ? 1 : 0;
    view.setUint16(6, 0, true);
    view.setUint32(8, pitch >>> 0, true);
    view.setUint32(12, (totalChunks * 28) >>> 0, true);

    let offset = 16;
    for (let bIdx = 0; bIdx < numBlocks; bIdx++) {
        const base = bIdx * 28;
        let maxAbs = 0;
        for (let i = 0; i < 28; i++) {
            const v = Math.abs(pcm[base + i]);
            if (v > maxAbs) maxAbs = v;
        }
        let shift = 12;
        for (let s = 12; s >= 0; s--) {
            if (maxAbs >> (12 - s) <= 7) {
                shift = s;
                break;
            }
        }
        const scale = 1 << (12 - shift);
        out[offset] = shift & 0x0f;
        if (loop) {
            if (bIdx === 0) out[offset + 1] = 0x06;
            else if (bIdx === numBlocks - 1) out[offset + 1] = 0x03;
            else out[offset + 1] = 0x02;
        } else {
            out[offset + 1] = bIdx === 0 ? 0x02 : 0x00;
        }
        for (let i = 0; i < 14; i++) {
            const n0 = Math.min(7, Math.max(-8, Math.round(pcm[base + 2 * i] / scale))) & 0x0f;
            const n1 = Math.min(7, Math.max(-8, Math.round(pcm[base + 2 * i + 1] / scale))) & 0x0f;
            out[offset + 2 + i] = n0 | (n1 << 4);
        }
        offset += 16;
    }

    if (!loop) {
        for (let t = 0; t < 4; t++) {
            out[offset] = 0x0c;
            out[offset + 1] = 0x01;
            offset += 16;
        }
    }
    return out;
}

/**
 * Decodes an Ogg Vorbis buffer via WebAudio and encodes it into SPU2 ADPCM `.adp` bytes.
 * @param {AudioContext} audioCtx
 * @param {Uint8Array} oggUint8
 * @param {number} targetSr
 * @param {number | null} maxSec
 * @param {boolean} loop
 * @param {number} volume
 * @returns {Promise<Uint8Array>}
 */
async function decodeAndEncodeOgg(audioCtx, oggUint8, targetSr, maxSec, loop, volume) {
    const copyBuf = new ArrayBuffer(oggUint8.byteLength);
    new Uint8Array(copyBuf).set(oggUint8);
    const decoded = await audioCtx.decodeAudioData(copyBuf);
    const dur = maxSec ? Math.min(decoded.duration, maxSec) : decoded.duration;
    const frameCount = Math.max(28 * 4, Math.floor(dur * targetSr));
    const offline = new OfflineAudioContext(1, frameCount, targetSr);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();
    const chData = rendered.getChannelData(0);
    const pcm = new Int32Array(chData.length);
    for (let i = 0; i < chData.length; i++) {
        pcm[i] = Math.min(32767, Math.max(-32768, Math.round(chData[i] * 32767 * volume)));
    }
    if (loop && pcm.length > targetSr) {
        const fadeLen = Math.min(Math.floor(targetSr / 4), Math.floor(pcm.length / 8));
        for (let i = 0; i < fadeLen; i++) {
            const fIn = i / fadeLen;
            const fOut = 1.0 - i / fadeLen;
            pcm[i] = Math.round(pcm[i] * fIn);
            pcm[pcm.length - fadeLen + i] = Math.round(pcm[pcm.length - fadeLen + i] * fOut);
        }
    }
    return encodePcmToAdpBytes(pcm, targetSr, loop);
}

/**
 * Converts all required SFX and music tracks from `Balatro.exe` into PS2 SPU2 `.adp` files.
 * @param {JSZipArchive} zip
 * @param {(ratio: number, sfxName: string) => void} [onSubProgress]
 * @returns {Promise<PipelineFileEntry[]>}
 */
export async function buildAllSoundsInBrowser(zip, onSubProgress) {
    const sfxList = [
        "button",
        "cancel",
        "card1",
        "card3",
        "cardSlide1",
        "cardFan2",
        "chips1",
        "chips2",
        "coin1",
        "crumple1",
        "foil1",
        "generic1",
        "glass1",
        "highlight1",
        "highlight2",
        "holo1",
        "multhit1",
        "multhit2",
        "negative",
        "other1",
        "paper1",
        "polychrome1",
        "slice1",
        "tarot1",
        "timpani",
        "whoosh",
        "win",
    ];
    const winAny = /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (window));
    const AudioCtx = /** @type {typeof AudioContext | undefined} */ (
        window.AudioContext || winAny["webkitAudioContext"]
    );
    if (!AudioCtx) {
        throw new Error("Web Audio API is not available in this browser.");
    }
    const audioCtx = new AudioCtx();
    /** @type {PipelineFileEntry[]} */
    const outFiles = [];
    const total = sfxList.length + 3;
    let done = 0;

    try {
        for (const sfx of sfxList) {
            const entry = zip.file(`resources/sounds/${sfx}.ogg`);
            if (entry) {
                const u8 = await entry.async("uint8array");
                const adp = await decodeAndEncodeOgg(audioCtx, u8, 16000, null, false, 0.65);
                outFiles.push({ path: `sounds/${sfx}.adp`, data: adp });
            }
            done++;
            if (onSubProgress) onSubProgress(done / total, `${sfx}.adp`);
        }

        const m1Entry = zip.file("resources/sounds/music1.ogg");
        if (!m1Entry) throw new Error("Missing audio asset in archive: resources/sounds/music1.ogg");
        const m1 = await m1Entry.async("uint8array");
        outFiles.push({
            path: "sounds/music1.adp",
            data: await decodeAndEncodeOgg(audioCtx, m1, 12000, 64, true, 0.48),
        });
        done++;
        if (onSubProgress) onSubProgress(done / total, "music1.adp");

        const m4Entry = zip.file("resources/sounds/music4.ogg");
        if (!m4Entry) throw new Error("Missing audio asset in archive: resources/sounds/music4.ogg");
        const m4 = await m4Entry.async("uint8array");
        outFiles.push({
            path: "sounds/music4.adp",
            data: await decodeAndEncodeOgg(audioCtx, m4, 12000, 52, true, 0.48),
        });
        done++;
        if (onSubProgress) onSubProgress(done / total, "music4.adp");

        outFiles.push({
            path: "sounds/silence.adp",
            data: encodePcmToAdpBytes(new Int32Array(28 * 4), 12000, false),
        });
        done++;
        if (onSubProgress) onSubProgress(1.0, "silence.adp");
    } finally {
        if (audioCtx.close) await audioCtx.close();
    }
    return outFiles;
}
