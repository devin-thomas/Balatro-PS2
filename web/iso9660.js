/**
 * @typedef {object} IsoInputEntry
 * @property {string} path
 * @property {Uint8Array | ArrayBuffer} data
 */

/**
 * @typedef {object} IsoNamedFile
 * @property {string} name
 * @property {Uint8Array} data
 * @property {number} lba
 */

/**
 * @typedef {object} IsoDirNode
 * @property {string} name
 * @property {boolean} isRoot
 * @property {number} parentIdx
 * @property {IsoNamedFile[]} files
 * @property {number} lba
 * @property {number} size
 */

const SECTOR_SIZE = 2048;

/**
 * Compares two ISO-9660 entry names using deterministic ASCII uppercase code-point order.
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
function compareIsoNames(a, b) {
    const ua = a.toUpperCase();
    const ub = b.toUpperCase();
    return ua < ub ? -1 : ua > ub ? 1 : 0;
}

/**
 * Writes a fixed-width ASCII string into a byte buffer.
 * @param {Uint8Array} buf
 * @param {number} offset
 * @param {string} str
 * @param {number} len
 * @param {number} [padByte=0x20]
 * @returns {void}
 */
function writeAscii(buf, offset, str, len, padByte = 0x20) {
    for (let i = 0; i < len; i++) {
        buf[offset + i] = i < str.length ? str.charCodeAt(i) & 0x7f : padByte;
    }
}

/**
 * Writes a fixed-width big-endian UCS-2 string (for Joliet descriptors/records).
 * @param {Uint8Array} buf
 * @param {number} offset
 * @param {string} str
 * @param {number} byteLen
 * @param {boolean} [padSpace=true]
 * @returns {void}
 */
function writeUcs2BE(buf, offset, str, byteLen, padSpace = true) {
    const maxChars = Math.floor(byteLen / 2);
    for (let i = 0; i < maxChars; i++) {
        const code = i < str.length ? str.charCodeAt(i) : padSpace ? 0x0020 : 0x0000;
        buf[offset + i * 2] = (code >> 8) & 0xff;
        buf[offset + i * 2 + 1] = code & 0xff;
    }
}

/**
 * Writes a 16-bit integer in both-byte (little + big endian) ISO-9660 format.
 * @param {Uint8Array} buf
 * @param {number} offset
 * @param {number} val
 * @returns {void}
 */
function writeBoth16(buf, offset, val) {
    const v = val & 0xffff;
    buf[offset] = v & 0xff;
    buf[offset + 1] = (v >> 8) & 0xff;
    buf[offset + 2] = (v >> 8) & 0xff;
    buf[offset + 3] = v & 0xff;
}

/**
 * Writes a 32-bit integer in both-byte (little + big endian) ISO-9660 format.
 * @param {Uint8Array} buf
 * @param {number} offset
 * @param {number} val
 * @returns {void}
 */
function writeBoth32(buf, offset, val) {
    const v = val >>> 0;
    buf[offset] = v & 0xff;
    buf[offset + 1] = (v >> 8) & 0xff;
    buf[offset + 2] = (v >> 16) & 0xff;
    buf[offset + 3] = (v >> 24) & 0xff;
    buf[offset + 4] = (v >> 24) & 0xff;
    buf[offset + 5] = (v >> 16) & 0xff;
    buf[offset + 6] = (v >> 8) & 0xff;
    buf[offset + 7] = v & 0xff;
}

/**
 * Writes a 32-bit little-endian integer.
 * @param {Uint8Array} buf
 * @param {number} offset
 * @param {number} val
 * @returns {void}
 */
function writeLe32(buf, offset, val) {
    const v = val >>> 0;
    buf[offset] = v & 0xff;
    buf[offset + 1] = (v >> 8) & 0xff;
    buf[offset + 2] = (v >> 16) & 0xff;
    buf[offset + 3] = (v >> 24) & 0xff;
}

/**
 * Writes a 32-bit big-endian integer.
 * @param {Uint8Array} buf
 * @param {number} offset
 * @param {number} val
 * @returns {void}
 */
function writeBe32(buf, offset, val) {
    const v = val >>> 0;
    buf[offset] = (v >> 24) & 0xff;
    buf[offset + 1] = (v >> 16) & 0xff;
    buf[offset + 2] = (v >> 8) & 0xff;
    buf[offset + 3] = v & 0xff;
}

/**
 * Writes a 16-bit little-endian integer.
 * @param {Uint8Array} buf
 * @param {number} offset
 * @param {number} val
 * @returns {void}
 */
function writeLe16(buf, offset, val) {
    const v = val & 0xffff;
    buf[offset] = v & 0xff;
    buf[offset + 1] = (v >> 8) & 0xff;
}

/**
 * Writes a 16-bit big-endian integer.
 * @param {Uint8Array} buf
 * @param {number} offset
 * @param {number} val
 * @returns {void}
 */
function writeBe16(buf, offset, val) {
    const v = val & 0xffff;
    buf[offset] = (v >> 8) & 0xff;
    buf[offset + 1] = v & 0xff;
}

/**
 * Writes a deterministic 7-byte ISO-9660 directory timestamp.
 * @param {Uint8Array} buf
 * @param {number} offset
 * @returns {void}
 */
function writeDirDateTime(buf, offset) {
    buf[offset] = 126;
    buf[offset + 1] = 11;
    buf[offset + 2] = 15;
    buf[offset + 3] = 12;
    buf[offset + 4] = 0;
    buf[offset + 5] = 0;
    buf[offset + 6] = 0;
}

/**
 * Writes a deterministic 17-byte ISO-9660 volume descriptor timestamp.
 * @param {Uint8Array} buf
 * @param {number} offset
 * @returns {void}
 */
function writeDecDateTime(buf, offset) {
    writeAscii(buf, offset, "2026111512000000", 16, 0x30);
    buf[offset + 16] = 0;
}

/**
 * Builds Rock Ridge SUSP entries (SP, PX, NM) for an ISO-9660 directory record.
 * @param {string | null} rrName
 * @param {boolean} isDir
 * @param {boolean} isRootSelf
 * @returns {Uint8Array}
 */
function buildRockRidgeSusp(rrName, isDir, isRootSelf) {
    /** @type {Uint8Array[]} */
    const chunks = [];
    if (isRootSelf) {
        const sp = new Uint8Array(7);
        sp[0] = 0x53;
        sp[1] = 0x50;
        sp[2] = 7;
        sp[3] = 1;
        sp[4] = 0xbe;
        sp[5] = 0xef;
        sp[6] = 0;
        chunks.push(sp);
    }
    const px = new Uint8Array(36);
    px[0] = 0x50;
    px[1] = 0x58;
    px[2] = 36;
    px[3] = 1;
    const mode = isDir ? 0o040555 : 0o100444;
    writeBoth32(px, 4, mode);
    writeBoth32(px, 12, 1);
    writeBoth32(px, 20, 0);
    writeBoth32(px, 28, 0);
    chunks.push(px);

    if (rrName) {
        const nameBytes = new TextEncoder().encode(rrName);
        const nmLen = 5 + nameBytes.length;
        const nm = new Uint8Array(nmLen);
        nm[0] = 0x4e;
        nm[1] = 0x4d;
        nm[2] = nmLen;
        nm[3] = 1;
        nm[4] = 0;
        nm.set(nameBytes, 5);
        chunks.push(nm);
    }

    let total = 0;
    for (let i = 0; i < chunks.length; i++) {
        total += chunks[i].length;
    }
    const out = new Uint8Array(total);
    let pos = 0;
    for (let i = 0; i < chunks.length; i++) {
        out.set(chunks[i], pos);
        pos += chunks[i].length;
    }
    return out;
}

/**
 * Serializes a single ISO-9660 directory record.
 * @param {number} extentLba
 * @param {number} dataLength
 * @param {boolean} isDir
 * @param {Uint8Array} identBytes
 * @param {Uint8Array | null} suspBytes
 * @returns {Uint8Array}
 */
function makeDirRecord(extentLba, dataLength, isDir, identBytes, suspBytes) {
    const idLen = identBytes.length;
    const padLen = idLen % 2 === 0 ? 1 : 0;
    const suspLen = suspBytes ? suspBytes.length : 0;
    let recLen = 33 + idLen + padLen + suspLen;
    if (recLen % 2 !== 0) recLen += 1;
    const rec = new Uint8Array(recLen);
    rec[0] = recLen;
    rec[1] = 0;
    writeBoth32(rec, 2, extentLba);
    writeBoth32(rec, 10, dataLength);
    writeDirDateTime(rec, 18);
    rec[25] = isDir ? 0x02 : 0x00;
    rec[26] = 0;
    rec[27] = 0;
    writeBoth16(rec, 28, 1);
    rec[32] = idLen;
    rec.set(identBytes, 33);
    if (suspBytes && suspLen > 0) {
        rec.set(suspBytes, 33 + idLen + padLen);
    }
    return rec;
}

/**
 * Packs directory records into 2048-byte sector-aligned buffers without crossing sector boundaries.
 * @param {readonly Uint8Array[]} records
 * @returns {Uint8Array}
 */
function packDirRecordsIntoSectors(records) {
    /** @type {Uint8Array[]} */
    const sectors = [];
    let cur = new Uint8Array(SECTOR_SIZE);
    let pos = 0;
    for (let i = 0; i < records.length; i++) {
        const r = records[i];
        if (pos + r.length > SECTOR_SIZE) {
            sectors.push(cur);
            cur = new Uint8Array(SECTOR_SIZE);
            pos = 0;
        }
        cur.set(r, pos);
        pos += r.length;
    }
    if (pos > 0 || sectors.length === 0) {
        sectors.push(cur);
    }
    const out = new Uint8Array(sectors.length * SECTOR_SIZE);
    for (let i = 0; i < sectors.length; i++) {
        out.set(sectors[i], i * SECTOR_SIZE);
    }
    return out;
}

/**
 * Builds an ISO-9660 or Joliet path table.
 * @param {readonly IsoDirNode[]} dirs
 * @param {boolean} isBe
 * @param {boolean} isJoliet
 * @returns {Uint8Array}
 */
function buildPathTable(dirs, isBe, isJoliet) {
    /** @type {Uint8Array[]} */
    const chunks = [];
    for (let i = 0; i < dirs.length; i++) {
        const d = dirs[i];
        /** @type {Uint8Array} */
        let idBytes;
        if (d.isRoot) {
            idBytes = new Uint8Array([0]);
        } else if (isJoliet) {
            idBytes = new Uint8Array(d.name.length * 2);
            writeUcs2BE(idBytes, 0, d.name, idBytes.length, false);
        } else {
            const up = d.name.toUpperCase();
            idBytes = new Uint8Array(up.length);
            writeAscii(idBytes, 0, up, up.length, 0);
        }
        const idLen = idBytes.length;
        const pad = idLen % 2;
        const rec = new Uint8Array(8 + idLen + pad);
        rec[0] = idLen;
        rec[1] = 0;
        if (isBe) {
            writeBe32(rec, 2, d.lba);
            writeBe16(rec, 6, d.parentIdx);
        } else {
            writeLe32(rec, 2, d.lba);
            writeLe16(rec, 6, d.parentIdx);
        }
        rec.set(idBytes, 8);
        chunks.push(rec);
    }
    let total = 0;
    for (let i = 0; i < chunks.length; i++) {
        total += chunks[i].length;
    }
    const out = new Uint8Array(total);
    let pos = 0;
    for (let i = 0; i < chunks.length; i++) {
        out.set(chunks[i], pos);
        pos += chunks[i].length;
    }
    return out;
}

/**
 * Builds the sector-aligned ISO-9660 directory table (with Rock Ridge SUSP) for a directory node.
 * @param {IsoDirNode} dirObj
 * @param {readonly IsoDirNode[]} allDirs
 * @returns {Uint8Array}
 */
function buildIsoDirSectors(dirObj, allDirs) {
    /** @type {Uint8Array[]} */
    const recs = [];
    const selfId = new Uint8Array([0]);
    const parentId = new Uint8Array([1]);
    const parentDir = allDirs[dirObj.parentIdx - 1];
    recs.push(
        makeDirRecord(
            dirObj.lba,
            dirObj.size || SECTOR_SIZE,
            true,
            selfId,
            buildRockRidgeSusp(null, true, dirObj.isRoot)
        )
    );
    recs.push(
        makeDirRecord(
            parentDir.lba,
            parentDir.size || SECTOR_SIZE,
            true,
            parentId,
            buildRockRidgeSusp(null, true, false)
        )
    );

    if (dirObj.isRoot) {
        for (let i = 1; i < allDirs.length; i++) {
            const sd = allDirs[i];
            const up = sd.name.toUpperCase();
            const idB = new Uint8Array(up.length);
            writeAscii(idB, 0, up, up.length, 0);
            recs.push(
                makeDirRecord(sd.lba, sd.size || SECTOR_SIZE, true, idB, buildRockRidgeSusp(sd.name, true, false))
            );
        }
    }

    for (let i = 0; i < dirObj.files.length; i++) {
        const f = dirObj.files[i];
        const up = f.name.toUpperCase() + ";1";
        const idB = new Uint8Array(up.length);
        writeAscii(idB, 0, up, up.length, 0);
        recs.push(makeDirRecord(f.lba || 0, f.data.length, false, idB, buildRockRidgeSusp(f.name, false, false)));
    }
    return packDirRecordsIntoSectors(recs);
}

/**
 * Builds the sector-aligned Joliet directory table for a directory node.
 * @param {IsoDirNode} dirObj
 * @param {readonly IsoDirNode[]} allDirs
 * @returns {Uint8Array}
 */
function buildJolietDirSectors(dirObj, allDirs) {
    /** @type {Uint8Array[]} */
    const recs = [];
    const selfId = new Uint8Array([0]);
    const parentId = new Uint8Array([1]);
    const parentDir = allDirs[dirObj.parentIdx - 1];
    recs.push(makeDirRecord(dirObj.lba, dirObj.size || SECTOR_SIZE, true, selfId, null));
    recs.push(makeDirRecord(parentDir.lba, parentDir.size || SECTOR_SIZE, true, parentId, null));

    if (dirObj.isRoot) {
        for (let i = 1; i < allDirs.length; i++) {
            const sd = allDirs[i];
            const idB = new Uint8Array(sd.name.length * 2);
            writeUcs2BE(idB, 0, sd.name, idB.length, false);
            recs.push(makeDirRecord(sd.lba, sd.size || SECTOR_SIZE, true, idB, null));
        }
    }

    for (let i = 0; i < dirObj.files.length; i++) {
        const f = dirObj.files[i];
        const idB = new Uint8Array(f.name.length * 2);
        writeUcs2BE(idB, 0, f.name, idB.length, false);
        recs.push(makeDirRecord(f.lba || 0, f.data.length, false, idB, null));
    }
    return packDirRecordsIntoSectors(recs);
}

/**
 * Masters a bootable PlayStation 2 ISO-9660 image with Joliet and Rock Ridge extensions.
 * @param {readonly IsoInputEntry[]} fileEntries
 * @returns {Uint8Array}
 */
export function buildPs2IsoImage(fileEntries) {
    /** @type {IsoNamedFile[]} */
    const rootFiles = [];
    /** @type {Map<string, IsoNamedFile[]>} */
    const subFilesMap = new Map();

    for (let i = 0; i < fileEntries.length; i++) {
        const entry = fileEntries[i];
        const parts = entry.path.replace(/^\/+/, "").split("/").filter(Boolean);
        const bytes = entry.data instanceof Uint8Array ? entry.data : new Uint8Array(entry.data);
        if (parts.length === 1) {
            rootFiles.push({ name: parts[0], data: bytes, lba: 0 });
        } else if (parts.length === 2) {
            const dirName = parts[0];
            let list = subFilesMap.get(dirName);
            if (!list) {
                list = [];
                subFilesMap.set(dirName, list);
            }
            list.push({ name: parts[1], data: bytes, lba: 0 });
        }
    }

    rootFiles.sort((a, b) => compareIsoNames(a.name, b.name));
    const dirNames = Array.from(subFilesMap.keys()).sort(compareIsoNames);
    for (const d of dirNames) {
        const list = subFilesMap.get(d);
        if (list) {
            list.sort((a, b) => compareIsoNames(a.name, b.name));
        }
    }

    /** @type {IsoDirNode[]} */
    const dirsIso = [{ name: "", isRoot: true, parentIdx: 1, files: rootFiles, lba: 0, size: 0 }];
    /** @type {IsoDirNode[]} */
    const dirsJoliet = [{ name: "", isRoot: true, parentIdx: 1, files: rootFiles, lba: 0, size: 0 }];

    for (const d of dirNames) {
        const files = subFilesMap.get(d) || [];
        dirsIso.push({ name: d, isRoot: false, parentIdx: 1, files, lba: 0, size: 0 });
        dirsJoliet.push({ name: d, isRoot: false, parentIdx: 1, files, lba: 0, size: 0 });
    }

    let curLba = 23;

    for (let pass = 0; pass < 2; pass++) {
        curLba = 23;
        for (let i = 0; i < dirsIso.length; i++) {
            const d = dirsIso[i];
            d.lba = curLba;
            const dummyBytes = buildIsoDirSectors(d, dirsIso);
            d.size = dummyBytes.length;
            curLba += dummyBytes.length / SECTOR_SIZE;
        }
        for (let i = 0; i < dirsJoliet.length; i++) {
            const d = dirsJoliet[i];
            d.lba = curLba;
            const dummyBytes = buildJolietDirSectors(d, dirsJoliet);
            d.size = dummyBytes.length;
            curLba += dummyBytes.length / SECTOR_SIZE;
        }
        for (let i = 0; i < dirsIso.length; i++) {
            const flist = dirsIso[i].files;
            for (let f = 0; f < flist.length; f++) {
                flist[f].lba = curLba;
                const sectors = Math.max(1, Math.ceil(flist[f].data.length / SECTOR_SIZE));
                curLba += sectors;
            }
        }
    }

    const totalSectors = curLba;
    const isoBytes = new Uint8Array(totalSectors * SECTOR_SIZE);

    const ptIsoLe = buildPathTable(dirsIso, false, false);
    const ptIsoBe = buildPathTable(dirsIso, true, false);
    const ptJolLe = buildPathTable(dirsJoliet, false, true);
    const ptJolBe = buildPathTable(dirsJoliet, true, true);

    isoBytes.set(ptIsoLe, 19 * SECTOR_SIZE);
    isoBytes.set(ptIsoBe, 20 * SECTOR_SIZE);
    isoBytes.set(ptJolLe, 21 * SECTOR_SIZE);
    isoBytes.set(ptJolBe, 22 * SECTOR_SIZE);

    for (let i = 0; i < dirsIso.length; i++) {
        const sec = buildIsoDirSectors(dirsIso[i], dirsIso);
        isoBytes.set(sec, dirsIso[i].lba * SECTOR_SIZE);
    }
    for (let i = 0; i < dirsJoliet.length; i++) {
        const sec = buildJolietDirSectors(dirsJoliet[i], dirsJoliet);
        isoBytes.set(sec, dirsJoliet[i].lba * SECTOR_SIZE);
    }
    for (let i = 0; i < dirsIso.length; i++) {
        const flist = dirsIso[i].files;
        for (let f = 0; f < flist.length; f++) {
            isoBytes.set(flist[f].data, flist[f].lba * SECTOR_SIZE);
        }
    }

    const pvd = new Uint8Array(SECTOR_SIZE);
    pvd[0] = 1;
    writeAscii(pvd, 1, "CD001", 5);
    pvd[6] = 1;
    writeAscii(pvd, 8, "PLAYSTATION", 32, 0x20);
    writeAscii(pvd, 40, "BALATRO_PS2", 32, 0x20);
    writeBoth32(pvd, 80, totalSectors);
    writeBoth16(pvd, 120, 1);
    writeBoth16(pvd, 124, 1);
    writeBoth16(pvd, 128, SECTOR_SIZE);
    writeBoth32(pvd, 132, ptIsoLe.length);
    writeLe32(pvd, 140, 19);
    writeLe32(pvd, 144, 0);
    writeBe32(pvd, 148, 20);
    writeBe32(pvd, 152, 0);
    const rootRecIso = makeDirRecord(dirsIso[0].lba, dirsIso[0].size, true, new Uint8Array([0]), null);
    pvd.set(rootRecIso, 156);
    writeAscii(pvd, 190, "", 128, 0x20);
    writeAscii(pvd, 318, "", 128, 0x20);
    writeAscii(pvd, 446, "", 128, 0x20);
    writeAscii(pvd, 574, "", 128, 0x20);
    writeAscii(pvd, 702, "", 37, 0x20);
    writeAscii(pvd, 739, "", 37, 0x20);
    writeAscii(pvd, 776, "", 37, 0x20);
    writeDecDateTime(pvd, 813);
    writeDecDateTime(pvd, 830);
    writeAscii(pvd, 847, "0000000000000000", 16, 0x30);
    writeDecDateTime(pvd, 864);
    pvd[881] = 1;
    isoBytes.set(pvd, 16 * SECTOR_SIZE);

    const svd = new Uint8Array(SECTOR_SIZE);
    svd[0] = 2;
    writeAscii(svd, 1, "CD001", 5);
    svd[6] = 1;
    writeUcs2BE(svd, 8, "PLAYSTATION", 32, true);
    writeUcs2BE(svd, 40, "BALATRO_PS2", 32, true);
    writeBoth32(svd, 80, totalSectors);
    svd[88] = 0x25;
    svd[89] = 0x2f;
    svd[90] = 0x45;
    writeBoth16(svd, 120, 1);
    writeBoth16(svd, 124, 1);
    writeBoth16(svd, 128, SECTOR_SIZE);
    writeBoth32(svd, 132, ptJolLe.length);
    writeLe32(svd, 140, 21);
    writeLe32(svd, 144, 0);
    writeBe32(svd, 148, 22);
    writeBe32(svd, 152, 0);
    const rootRecJol = makeDirRecord(dirsJoliet[0].lba, dirsJoliet[0].size, true, new Uint8Array([0]), null);
    svd.set(rootRecJol, 156);
    writeUcs2BE(svd, 190, "", 128, true);
    writeUcs2BE(svd, 318, "", 128, true);
    writeUcs2BE(svd, 446, "", 128, true);
    writeUcs2BE(svd, 574, "", 128, true);
    writeUcs2BE(svd, 702, "", 37, true);
    writeUcs2BE(svd, 739, "", 37, true);
    writeUcs2BE(svd, 776, "", 37, true);
    writeDecDateTime(svd, 813);
    writeDecDateTime(svd, 830);
    writeAscii(svd, 847, "0000000000000000", 16, 0x30);
    writeDecDateTime(svd, 864);
    svd[881] = 1;
    isoBytes.set(svd, 17 * SECTOR_SIZE);

    const term = new Uint8Array(SECTOR_SIZE);
    term[0] = 255;
    writeAscii(term, 1, "CD001", 5);
    term[6] = 1;
    isoBytes.set(term, 18 * SECTOR_SIZE);

    return isoBytes;
}
