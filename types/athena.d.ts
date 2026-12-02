export {};

declare global {
    interface AthenaColor {
        r: number;
        g: number;
        b: number;
        a: number;
    }

    const Color: {
        new(r: number, g: number, b: number, a?: number): AthenaColor;
    };

    const LINEAR: number;
    const NEAREST: number;

    interface AthenaImage {
        width: number;
        height: number;
        filter: number;
        startx: number;
        starty: number;
        endx: number;
        endy: number;
        color: AthenaColor;
        angle: number;
        draw(x: number, y: number): void;
    }

    const Image: {
        new(path: string): AthenaImage;
    };

    interface AthenaFont {
        scale: number;
        color: AthenaColor | null;
        align: number;
        dropshadow: number;
        getTextSize(text: string): { width: number; height: number };
        print(x: number, y: number, text: string): void;
    }

    const Font: {
        new(path: string): AthenaFont;
    };

    const Draw: {
        rect(x: number, y: number, w: number, h: number, color: AthenaColor): void;
        line?(x1: number, y1: number, x2: number, y2: number, color: AthenaColor): void;
    };

    const Screen: {
        DEPTH_TEST_ENABLE: number;
        setParam(param: number, value: boolean | number): void;
        clear(color?: AthenaColor): void;
        flip(): void;
    };

    interface AthenaSfx {
        play(channel?: number): void;
    }

    const Sound: {
        setVolume(vol: number): void;
        Sfx(path: string): AthenaSfx;
    };

    interface AthenaPad {
        lx: number;
        ly?: number;
        rx?: number;
        ry?: number;
        update(): void;
        justPressed(button: number): boolean;
        pressed(button: number): boolean;
    }

    const Pads: {
        CROSS: number;
        CIRCLE: number;
        SQUARE: number;
        TRIANGLE: number;
        L1: number;
        R1: number;
        L2: number;
        R2: number;
        SELECT: number;
        START: number;
        LEFT: number;
        RIGHT: number;
        UP: number;
        DOWN: number;
        get(port: number): AthenaPad;
    };

    const IOP: {
        loadDefaultModule?(name: string): unknown;
    };

    const System: {
        getMCInfo?(slot: number): unknown;
    };

    interface AthenaFile {
        readAsString(): string;
        puts(text: string): void;
        flush(): void;
        close(): void;
    }

    const std: {
        open(path: string, mode: string): AthenaFile | null;
        evalScript?(code: string): unknown;
        reload?(): void;
    };

    const os: {
        mkdir(path: string): number;
        stat?(path: string): [unknown, number];
    };

    var __BALATRO_HEADLESS_TEST__: boolean | undefined;
}
