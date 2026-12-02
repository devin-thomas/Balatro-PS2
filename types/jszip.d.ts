export {};

declare global {
    interface JSZipEntry {
        name: string;
        dir: boolean;
        async(type: "string"): Promise<string>;
        async(type: "uint8array"): Promise<Uint8Array>;
        async(type: "arraybuffer"): Promise<ArrayBuffer>;
    }

    interface JSZipArchive {
        files: Record<string, JSZipEntry>;
        file(path: string): JSZipEntry | null;
    }

    const JSZip: {
        loadAsync(data: ArrayBuffer | Uint8Array | Blob): Promise<JSZipArchive>;
    };
}
