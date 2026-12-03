/** @typedef {import("./builder.js").PipelineFileEntry} PipelineFileEntry */

/**
 * Creates an offscreen canvas with exact dimensions.
 * @param {number} w
 * @param {number} h
 * @returns {HTMLCanvasElement}
 */
function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
}

/**
 * Gets a 2D rendering context or throws if unavailable.
 * @param {HTMLCanvasElement} canvas
 * @param {boolean} [willReadFrequently=false]
 * @returns {CanvasRenderingContext2D}
 */
function getContext2d(canvas, willReadFrequently = false) {
    const ctx = canvas.getContext("2d", willReadFrequently ? { willReadFrequently: true } : undefined);
    if (!ctx) {
        throw new Error("2D canvas context is unavailable in this browser.");
    }
    return ctx;
}

/**
 * Applies a subtle unsharp mask and alpha thresholding to a canvas context.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {number} [amount=0.42]
 * @param {number} [alphaCut=96]
 * @param {boolean} [preserveAlpha=false]
 * @returns {void}
 */
function applyUnsharpAndThresholdAlpha(ctx, w, h, amount = 0.42, alphaCut = 96, preserveAlpha = false) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const src = imgData.data;
    const copy = new Uint8ClampedArray(src);
    let hasSemi = false;
    if (preserveAlpha) {
        for (let i = 3; i < copy.length; i += 4) {
            if (copy[i] > 16 && copy[i] < 235) {
                hasSemi = true;
                break;
            }
        }
    }
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const idx = (y * w + x) * 4;
            const a = copy[idx + 3];
            src[idx + 3] = hasSemi ? (a < 12 ? 0 : a) : a >= alphaCut ? 255 : 0;
            if (src[idx + 3] === 0) continue;
            if (x > 0 && x < w - 1 && y > 0 && y < h - 1) {
                for (let c = 0; c < 3; c++) {
                    const center = copy[idx + c];
                    const blur =
                        (copy[((y - 1) * w + x) * 4 + c] +
                            copy[((y + 1) * w + x) * 4 + c] +
                            copy[(y * w + (x - 1)) * 4 + c] +
                            copy[(y * w + (x + 1)) * 4 + c] +
                            center * 4) /
                        8;
                    const diff = center - blur;
                    src[idx + c] = Math.min(255, Math.max(0, Math.round(center + diff * amount)));
                }
            }
        }
    }
    ctx.putImageData(imgData, 0, 0);
}

/**
 * Encodes an HTMLCanvasElement to PNG bytes using `canvas.toBlob`.
 * @param {HTMLCanvasElement} canvas
 * @returns {Promise<Uint8Array>}
 */
async function canvasToUint8Array(canvas) {
    /** @type {Blob | null} */
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) {
        throw new Error("Failed to encode canvas to PNG blob.");
    }
    const ab = await blob.arrayBuffer();
    return new Uint8Array(ab);
}

const PNG_CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        t[n] = c >>> 0;
    }
    return t;
})();

/**
 * Computes IEEE 802.3 CRC-32 for PNG chunk payloads.
 * @param {Uint8Array} bytes
 * @returns {number}
 */
function pngCrc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = PNG_CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}

/**
 * Builds a raw PNG chunk with length, tag, payload, and CRC-32.
 * @param {string} tagStr
 * @param {Uint8Array} dataBytes
 * @returns {Uint8Array}
 */
function makePngChunk(tagStr, dataBytes) {
    const len = dataBytes.length;
    const out = new Uint8Array(12 + len);
    const view = new DataView(out.buffer);
    view.setUint32(0, len >>> 0, false);
    for (let i = 0; i < 4; i++) out[4 + i] = tagStr.charCodeAt(i);
    out.set(dataBytes, 8);
    view.setUint32(8 + len, pngCrc32(out.subarray(4, 8 + len)), false);
    return out;
}

/**
 * Quantizes a canvas to an 8-bit paletted (CLUT8) PNG with alpha transparency for PS2 GS VRAM.
 * @param {HTMLCanvasElement} canvas
 * @returns {Promise<Uint8Array>}
 */
async function canvasToPalettedPngUint8Array(canvas) {
    if (typeof CompressionStream === "undefined") {
        return canvasToUint8Array(canvas);
    }
    const w = canvas.width;
    const h = canvas.height;
    const ctx = getContext2d(canvas, true);
    const rgba = ctx.getImageData(0, 0, w, h).data;
    const nPx = w * h;

    const plte = new Uint8Array(256 * 3);
    const trns = new Uint8Array(256);
    const indices = new Uint8Array(nPx);
    /** @type {Map<number, { count: number, sr: number, sg: number, sb: number, sa: number, id: number }>} */
    const buckets = new Map();

    /** @type {Map<number, number>} */
    const exactMap = new Map();
    let tooManyExact = false;
    for (let p = 0; p < nPx; p++) {
        const off = p * 4;
        const a = rgba[off + 3];
        if (a < 8) continue;
        const key = ((rgba[off] << 24) | (rgba[off + 1] << 16) | (rgba[off + 2] << 8) | a) >>> 0;
        if (!exactMap.has(key)) {
            if (exactMap.size >= 255) {
                tooManyExact = true;
                break;
            }
            const ci = exactMap.size + 1;
            exactMap.set(key, ci);
            plte[ci * 3] = rgba[off];
            plte[ci * 3 + 1] = rgba[off + 1];
            plte[ci * 3 + 2] = rgba[off + 2];
            trns[ci] = a;
        }
    }

    if (!tooManyExact) {
        for (let p = 0; p < nPx; p++) {
            const off = p * 4;
            const a = rgba[off + 3];
            if (a < 8) {
                indices[p] = 0;
                continue;
            }
            const key = ((rgba[off] << 24) | (rgba[off + 1] << 16) | (rgba[off + 2] << 8) | a) >>> 0;
            indices[p] = exactMap.get(key) || 0;
        }
    } else {
        for (let shift = 3; shift <= 5; shift++) {
            buckets.clear();
            for (let p = 0; p < nPx; p++) {
                const off = p * 4;
                const a = rgba[off + 3];
                if (a < 8) continue;
                const rQ = rgba[off] >> shift;
                const gQ = rgba[off + 1] >> shift;
                const bQ = rgba[off + 2] >> shift;
                const aQ = a >> (shift + 1);
                const k = (rQ << 18) | (gQ << 12) | (bQ << 6) | aQ;
                let b = buckets.get(k);
                if (!b) {
                    b = { count: 0, sr: 0, sg: 0, sb: 0, sa: 0, id: 0 };
                    buckets.set(k, b);
                }
                b.count++;
                b.sr += rgba[off];
                b.sg += rgba[off + 1];
                b.sb += rgba[off + 2];
                b.sa += a;
            }
            if (buckets.size <= 255 || shift === 5) break;
        }
        const sorted = Array.from(buckets.values()).sort((x, y) => y.count - x.count);
        const palEntries = sorted.slice(0, 255);
        for (let i = 0; i < palEntries.length; i++) {
            const e = palEntries[i];
            const ci = i + 1;
            plte[ci * 3] = Math.round(e.sr / e.count);
            plte[ci * 3 + 1] = Math.round(e.sg / e.count);
            plte[ci * 3 + 2] = Math.round(e.sb / e.count);
            trns[ci] = Math.round(e.sa / e.count);
            e.id = ci;
        }
        for (let p = 0; p < nPx; p++) {
            const off = p * 4;
            const a = rgba[off + 3];
            if (a < 8) {
                indices[p] = 0;
                continue;
            }
            let bestCi = 1;
            let bestDist = 1e12;
            const r = rgba[off];
            const g = rgba[off + 1];
            const b = rgba[off + 2];
            for (let ci = 1; ci <= palEntries.length; ci++) {
                const dr = r - plte[ci * 3];
                const dg = g - plte[ci * 3 + 1];
                const db = b - plte[ci * 3 + 2];
                const da = a - trns[ci];
                const d = dr * dr + dg * dg + db * db + da * da;
                if (d < bestDist) {
                    bestDist = d;
                    bestCi = ci;
                    if (d === 0) break;
                }
            }
            indices[p] = bestCi;
        }
    }

    const raw = new Uint8Array((w + 1) * h);
    for (let y = 0; y < h; y++) {
        raw[y * (w + 1)] = 0;
        raw.set(indices.subarray(y * w, (y + 1) * w), y * (w + 1) + 1);
    }
    const cs = new CompressionStream("deflate");
    const idatPromise = new Response(cs.readable).arrayBuffer();
    const writer = cs.writable.getWriter();
    await writer.write(raw);
    await writer.close();
    const idat = new Uint8Array(await idatPromise);

    const ihdr = new Uint8Array(13);
    const iv = new DataView(ihdr.buffer);
    iv.setUint32(0, w, false);
    iv.setUint32(4, h, false);
    ihdr[8] = 8;
    ihdr[9] = 3;
    const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const chunks = [
        sig,
        makePngChunk("IHDR", ihdr),
        makePngChunk("PLTE", plte),
        makePngChunk("tRNS", trns),
        makePngChunk("IDAT", idat),
        makePngChunk("IEND", new Uint8Array(0)),
    ];
    let total = 0;
    for (const c of chunks) total += c.length;
    const out = new Uint8Array(total);
    let pos = 0;
    for (const c of chunks) {
        out.set(c, pos);
        pos += c.length;
    }
    return out;
}

/**
 * Decodes a PNG image from the JSZip archive into an ImageBitmap.
 * @param {JSZipArchive} zip
 * @param {string} relPath
 * @returns {Promise<ImageBitmap>}
 */
async function loadZipImage(zip, relPath) {
    const entry = zip.file(relPath);
    if (!entry) throw new Error(`Missing texture in archive: ${relPath}`);
    const u8 = await entry.async("uint8array");
    const buffer = new ArrayBuffer(u8.byteLength);
    new Uint8Array(buffer).set(u8);
    const blob = new Blob([buffer], { type: "image/png" });
    return await createImageBitmap(blob);
}

/**
 * Downscales a sprite grid tile-by-tile with unsharp masking and alpha thresholding.
 * @param {ImageBitmap} srcBmp
 * @param {number} cols
 * @param {number} rows
 * @param {number} tw
 * @param {number} th
 * @param {boolean} [preserveAlpha=false]
 * @returns {HTMLCanvasElement}
 */
function drawSharpenedGrid(srcBmp, cols, rows, tw, th, preserveAlpha = false) {
    const outCanvas = makeCanvas(cols * tw, rows * th);
    const outCtx = getContext2d(outCanvas);
    const srcTw = Math.floor(srcBmp.width / cols);
    const srcTh = Math.floor(srcBmp.height / rows);
    const tileCanvas = makeCanvas(tw, th);
    const tileCtx = getContext2d(tileCanvas, true);
    tileCtx.imageSmoothingEnabled = true;
    tileCtx.imageSmoothingQuality = "high";

    for (let ry = 0; ry < rows; ry++) {
        for (let cx = 0; cx < cols; cx++) {
            tileCtx.clearRect(0, 0, tw, th);
            tileCtx.drawImage(srcBmp, cx * srcTw, ry * srcTh, srcTw, srcTh, 0, 0, tw, th);
            applyUnsharpAndThresholdAlpha(tileCtx, tw, th, 0.45, 96, preserveAlpha);
            outCtx.drawImage(tileCanvas, cx * tw, ry * th);
        }
    }
    return outCanvas;
}

/**
 * Renders one quadrant of the pre-baked PS2 swirl background atlas.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} qx
 * @param {number} qy
 * @param {number} size
 * @param {readonly [number, number, number]} c1
 * @param {readonly [number, number, number]} c2
 * @param {readonly [number, number, number]} c3
 * @param {number} contrast
 * @param {number} spinAmount
 * @param {number} timeVal
 * @param {number} spinTimeVal
 * @returns {void}
 */
function renderBalatroShaderQuadrantToData(ctx, qx, qy, size, c1, c2, c3, contrast, spinAmount, timeVal, spinTimeVal) {
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;
    const diag = Math.hypot(size, size);
    const speed0 = spinTimeVal * 0.5 * 0.2 + 302.2;
    const spd = timeVal * 2.0;
    const contrastMod = 0.25 * contrast + 0.5 * spinAmount + 1.2;
    const baseW = 0.3 / contrast;
    const remW = 1.0 - baseW;

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            let uvX = (x - 0.5 * size) / diag;
            let uvY = (y - 0.5 * size) / diag;
            const uvLen = Math.hypot(uvX, uvY);
            const newAngle = Math.atan2(uvY, uvX) + speed0 - 0.5 * 20.0 * (spinAmount * uvLen + (1.0 - spinAmount));
            uvX = uvLen * Math.cos(newAngle) * 30.0;
            uvY = uvLen * Math.sin(newAngle) * 30.0;
            let uv2X = uvX + uvY;
            let uv2Y = uvX + uvY;
            for (let i = 0; i < 5; i++) {
                const sMx = Math.sin(Math.max(uvX, uvY));
                uv2X += sMx + uvX;
                uv2Y += sMx + uvY;
                uvX += 0.5 * Math.cos(5.1123314 + 0.353 * uv2Y + spd * 0.131121);
                uvY += 0.5 * Math.sin(uv2X - 0.113 * spd);
                const d = Math.cos(uvX + uvY) - Math.sin(uvX * 0.711 - uvY);
                uvX -= d;
                uvY -= d;
            }
            const paintRes = Math.min(2.0, Math.max(0.0, Math.hypot(uvX, uvY) * 0.035 * contrastMod));
            const c1p = Math.max(0.0, 1.0 - contrastMod * Math.abs(1.0 - paintRes));
            const c2p = Math.max(0.0, 1.0 - contrastMod * Math.abs(paintRes));
            const c3p = 1.0 - Math.min(1.0, c1p + c2p);
            const idx = (y * size + x) * 4;
            data[idx] = Math.min(
                255,
                Math.max(0, Math.round(baseW * c1[0] + remW * (c1[0] * c1p + c2[0] * c2p + c3[0] * c3p)))
            );
            data[idx + 1] = Math.min(
                255,
                Math.max(0, Math.round(baseW * c1[1] + remW * (c1[1] * c1p + c2[1] * c2p + c3[1] * c3p)))
            );
            data[idx + 2] = Math.min(
                255,
                Math.max(0, Math.round(baseW * c1[2] + remW * (c1[2] * c1p + c2[2] * c2p + c3[2] * c3p)))
            );
            data[idx + 3] = 255;
        }
    }
    ctx.putImageData(imgData, qx, qy);
}

/**
 * Generates all PS2-sized paletted texture atlases in the browser.
 * @param {JSZipArchive} zip
 * @param {(name: string, canvas: HTMLCanvasElement) => void} [onPreview]
 * @returns {Promise<PipelineFileEntry[]>}
 */
export async function buildAllTexturesInBrowser(zip, onPreview) {
    const TILE_W = 36;
    const TILE_H = 48;
    const JOKER_W = 34;
    const JOKER_H = 50;
    const SHOP_W = 38;
    const SHOP_H = 52;
    const TAROT_W = 32;
    const TAROT_H = 42;
    const DECK_W = 50;
    const DECK_H = 68;
    const BLIND_W = 44;

    const enhSrc = await loadZipImage(zip, "resources/textures/1x/Enhancers.png");
    const deckSrc = await loadZipImage(zip, "resources/textures/1x/8BitDeck.png");
    const deckHcSrc = zip.file("resources/textures/1x/8BitDeck_opt2.png")
        ? await loadZipImage(zip, "resources/textures/1x/8BitDeck_opt2.png")
        : deckSrc;

    const workTile = makeCanvas(71, 95);
    const workCtx = getContext2d(workTile, true);
    const cardCanvas = makeCanvas(DECK_W, DECK_H);
    const cardCtx = getContext2d(cardCanvas, true);

    /**
     * Builds a pair of deck texture sheets (`deck_0` + `deck_1`).
     * @param {ImageBitmap} srcBmp
     * @returns {[HTMLCanvasElement, HTMLCanvasElement]}
     */
    function buildDeckPair(srcBmp) {
        const d0Canvas = makeCanvas(7 * DECK_W, 4 * DECK_H);
        const d0Ctx = getContext2d(d0Canvas);
        const d1Canvas = makeCanvas(7 * DECK_W, 4 * DECK_H);
        const d1Ctx = getContext2d(d1Canvas);

        /**
         * Renders one crisp playing card tile.
         * @param {number} col
         * @param {number} row
         * @returns {HTMLCanvasElement}
         */
        function buildCrispCard(col, row) {
            workCtx.clearRect(0, 0, 71, 95);
            workCtx.drawImage(srcBmp, col * 71, row * 95, 71, 95, 0, 0, 71, 95);
            workCtx.clearRect(5, 6, 10, 20);
            workCtx.clearRect(56, 69, 10, 20);

            cardCtx.clearRect(0, 0, DECK_W, DECK_H);
            cardCtx.imageSmoothingEnabled = false;
            if (col === 9 || col === 10 || col === 11) {
                cardCtx.drawImage(srcBmp, col * 71 + 17, row * 95 + 11, 37, 73, 12, 8, 26, 52);
            } else {
                cardCtx.drawImage(workTile, 0, 0, 71, 95, 0, 0, DECK_W, DECK_H);
            }
            cardCtx.drawImage(srcBmp, col * 71 + 5, row * 95 + 6, 10, 20, 2, 3, 10, 20);
            cardCtx.drawImage(srcBmp, col * 71 + 56, row * 95 + 69, 10, 20, DECK_W - 12, DECK_H - 23, 10, 20);
            return cardCanvas;
        }

        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 7; c++) {
                d0Ctx.drawImage(buildCrispCard(c, r), c * DECK_W, r * DECK_H);
            }
            for (let c = 7; c < 13; c++) {
                d1Ctx.drawImage(buildCrispCard(c, r), (c - 7) * DECK_W, r * DECK_H);
            }
        }

        const backCoords = [
            [0, 0],
            [0, 2],
            [2, 2],
            [5, 0],
        ];
        for (let rIdx = 0; rIdx < backCoords.length; rIdx++) {
            const [bx, by] = backCoords[rIdx];
            cardCtx.clearRect(0, 0, DECK_W, DECK_H);
            cardCtx.imageSmoothingEnabled = true;
            cardCtx.imageSmoothingQuality = "high";
            cardCtx.drawImage(enhSrc, bx * 71, by * 95, 71, 95, 0, 0, DECK_W, DECK_H);
            applyUnsharpAndThresholdAlpha(cardCtx, DECK_W, DECK_H, 0.45, 96);
            d1Ctx.drawImage(cardCanvas, 6 * DECK_W, rIdx * DECK_H);
        }
        return [d0Canvas, d1Canvas];
    }

    const [deck0Canvas, deck1Canvas] = buildDeckPair(deckSrc);
    const [deckHc0Canvas, deckHc1Canvas] = buildDeckPair(deckHcSrc);

    if (onPreview) onPreview("deck_0.png", deck0Canvas);

    const enhancersCanvas = drawSharpenedGrid(enhSrc, 7, 5, TILE_W, TILE_H, true);
    const tarotsCanvas = drawSharpenedGrid(
        await loadZipImage(zip, "resources/textures/1x/Tarots.png"),
        10,
        6,
        TAROT_W,
        TAROT_H
    );
    const soulTile = makeCanvas(TAROT_W, TAROT_H);
    const soulTileCtx = getContext2d(soulTile, true);
    soulTileCtx.imageSmoothingEnabled = true;
    soulTileCtx.imageSmoothingQuality = "high";
    soulTileCtx.drawImage(enhSrc, 0, 95, 71, 95, 0, 0, TAROT_W, TAROT_H);
    applyUnsharpAndThresholdAlpha(soulTileCtx, TAROT_W, TAROT_H, 0.45, 96);
    getContext2d(tarotsCanvas).drawImage(soulTile, 9 * TAROT_W, 5 * TAROT_H);
    const vouchersCanvas = drawSharpenedGrid(
        await loadZipImage(zip, "resources/textures/1x/Vouchers.png"),
        9,
        4,
        SHOP_W,
        SHOP_H
    );
    const boostersCanvas = drawSharpenedGrid(
        await loadZipImage(zip, "resources/textures/1x/boosters.png"),
        4,
        9,
        SHOP_W,
        SHOP_H
    );
    const tagsCanvas = drawSharpenedGrid(await loadZipImage(zip, "resources/textures/1x/tags.png"), 6, 5, 34, 34);
    const stickersCanvas = drawSharpenedGrid(
        await loadZipImage(zip, "resources/textures/1x/stickers.png"),
        5,
        3,
        JOKER_W,
        JOKER_H
    );
    const chipsCanvas = drawSharpenedGrid(await loadZipImage(zip, "resources/textures/1x/chips.png"), 5, 2, 32, 32);

    const jokersSrc = await loadZipImage(zip, "resources/textures/1x/Jokers.png");
    /** @type {Record<string, [number, number]>} */
    const soulOverlays = {
        "0,0": [0, 9],
        "4,12": [2, 9],
        "3,8": [3, 9],
        "4,8": [4, 9],
        "5,8": [5, 9],
        "6,8": [6, 9],
        "7,8": [7, 9],
    };
    const jokersCanvas = makeCanvas(15 * JOKER_W, 10 * JOKER_H);
    const jokersCtx = getContext2d(jokersCanvas);
    const jTile = makeCanvas(JOKER_W, JOKER_H);
    const jTileCtx = getContext2d(jTile, true);
    jTileCtx.imageSmoothingEnabled = true;
    jTileCtx.imageSmoothingQuality = "high";

    for (let origY = 0; origY < 16; origY++) {
        if (origY === 9) continue;
        for (let origX = 0; origX < 10; origX++) {
            const packedIdx = (origY > 9 ? origY - 1 : origY) * 10 + origX;
            if (packedIdx >= 150) continue;
            jTileCtx.clearRect(0, 0, JOKER_W, JOKER_H);
            jTileCtx.drawImage(jokersSrc, origX * 71, origY * 95, 71, 95, 0, 0, JOKER_W, JOKER_H);
            const sk = `${origX},${origY}`;
            if (soulOverlays[sk]) {
                const [sx, sy] = soulOverlays[sk];
                jTileCtx.drawImage(jokersSrc, sx * 71, sy * 95, 71, 95, 0, 0, JOKER_W, JOKER_H);
            }
            applyUnsharpAndThresholdAlpha(jTileCtx, JOKER_W, JOKER_H, 0.45, 96);
            jokersCtx.drawImage(jTile, (packedIdx % 15) * JOKER_W, Math.floor(packedIdx / 15) * JOKER_H);
        }
    }
    if (onPreview) onPreview("jokers.png", jokersCanvas);

    const logoSrc = await loadZipImage(zip, "resources/textures/1x/balatro.png");
    const logoCanvas = makeCanvas(260, 168);
    const logoCtx = getContext2d(logoCanvas);
    logoCtx.imageSmoothingEnabled = true;
    logoCtx.imageSmoothingQuality = "high";
    logoCtx.drawImage(logoSrc, 0, 0, 260, 168);

    const blindsSrc2x = await loadZipImage(zip, "resources/textures/2x/BlindChips.png");
    const blindsCanvas = makeCanvas(8 * BLIND_W, 4 * BLIND_W);
    const blindsCtx = getContext2d(blindsCanvas);
    const bTile = makeCanvas(BLIND_W, BLIND_W);
    const bTileCtx = getContext2d(bTile, true);
    bTileCtx.imageSmoothingEnabled = true;
    bTileCtx.imageSmoothingQuality = "high";

    for (let row = 0; row < 31; row++) {
        bTileCtx.clearRect(0, 0, BLIND_W, BLIND_W);
        bTileCtx.drawImage(blindsSrc2x, 0, row * 68, 68, 68, 0, 0, BLIND_W, BLIND_W);
        applyUnsharpAndThresholdAlpha(bTileCtx, BLIND_W, BLIND_W, 0.5, 90);
        blindsCtx.drawImage(bTile, (row % 8) * BLIND_W, Math.floor(row / 8) * BLIND_W);
    }

    const chipsSrc2x = await loadZipImage(zip, "resources/textures/2x/chips.png");
    bTileCtx.clearRect(0, 0, BLIND_W, BLIND_W);
    bTileCtx.drawImage(chipsSrc2x, 0, 0, 58, 58, 0, 0, BLIND_W, BLIND_W);
    applyUnsharpAndThresholdAlpha(bTileCtx, BLIND_W, BLIND_W, 0.45, 90);
    blindsCtx.drawImage(bTile, 7 * BLIND_W, 3 * BLIND_W);
    if (onPreview) onPreview("blinds.png", blindsCanvas);

    const bgCanvas = makeCanvas(256, 256);
    const bgCtx = getContext2d(bgCanvas);
    renderBalatroShaderQuadrantToData(
        bgCtx,
        0,
        0,
        128,
        [254, 95, 85],
        [0, 157, 255],
        [22, 30, 38],
        2.1,
        0.55,
        14.2,
        18.5
    );
    renderBalatroShaderQuadrantToData(
        bgCtx,
        128,
        0,
        128,
        [66, 146, 110],
        [38, 92, 68],
        [19, 48, 36],
        1.95,
        0.35,
        21.6,
        11.0
    );
    renderBalatroShaderQuadrantToData(
        bgCtx,
        0,
        128,
        128,
        [175, 50, 64],
        [82, 28, 58],
        [26, 12, 24],
        2.1,
        0.62,
        31.4,
        24.0
    );
    renderBalatroShaderQuadrantToData(
        bgCtx,
        128,
        128,
        128,
        [54, 118, 98],
        [30, 68, 60],
        [16, 36, 34],
        1.95,
        0.35,
        9.8,
        15.0
    );
    if (onPreview) onPreview("bg_swirl.png", bgCanvas);

    return [
        { path: "textures/deck_0.png", data: await canvasToPalettedPngUint8Array(deck0Canvas) },
        { path: "textures/deck_1.png", data: await canvasToPalettedPngUint8Array(deck1Canvas) },
        { path: "textures/deck_hc_0.png", data: await canvasToPalettedPngUint8Array(deckHc0Canvas) },
        { path: "textures/deck_hc_1.png", data: await canvasToPalettedPngUint8Array(deckHc1Canvas) },
        { path: "textures/enhancers.png", data: await canvasToPalettedPngUint8Array(enhancersCanvas) },
        { path: "textures/tarots.png", data: await canvasToPalettedPngUint8Array(tarotsCanvas) },
        { path: "textures/vouchers.png", data: await canvasToPalettedPngUint8Array(vouchersCanvas) },
        { path: "textures/boosters.png", data: await canvasToPalettedPngUint8Array(boostersCanvas) },
        { path: "textures/tags.png", data: await canvasToPalettedPngUint8Array(tagsCanvas) },
        { path: "textures/stickers.png", data: await canvasToPalettedPngUint8Array(stickersCanvas) },
        { path: "textures/chips.png", data: await canvasToPalettedPngUint8Array(chipsCanvas) },
        { path: "textures/jokers.png", data: await canvasToPalettedPngUint8Array(jokersCanvas) },
        { path: "textures/logo.png", data: await canvasToPalettedPngUint8Array(logoCanvas) },
        { path: "textures/blinds.png", data: await canvasToPalettedPngUint8Array(blindsCanvas) },
        { path: "textures/bg_swirl.png", data: await canvasToPalettedPngUint8Array(bgCanvas) },
    ];
}
