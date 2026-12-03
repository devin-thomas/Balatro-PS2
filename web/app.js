import { runBrowserIsoPipeline } from "./builder.js";

/** @type {boolean} */
let isBossTheme = false;

/** @type {Uint8Array | null} */
let lastGeneratedIsoBytes = null;

/**
 * Queries a required DOM element by ID and throws if missing.
 * @template {HTMLElement} T
 * @param {string} id
 * @returns {T}
 */
function getRequiredEl(id) {
    const el = document.getElementById(id);
    if (!el) {
        throw new Error(`Missing required element #${id}`);
    }
    return /** @type {T} */ (el);
}

/**
 * Updates the theme indicator label to match the active table theme.
 * @returns {void}
 */
function updateThemeIndicator() {
    getRequiredEl("theme-indicator").textContent = isBossTheme ? "Boss" : "Felt";
}

/**
 * Initializes the WebGL Balatro swirl shader background and returns a redraw hook.
 * Draws a single static frame when `prefers-reduced-motion: reduce` is active.
 * @returns {() => void} Redraw callback for theme updates under reduced motion.
 */
function initWebGlSwirlBackground() {
    const canvas = /** @type {HTMLCanvasElement} */ (getRequiredEl("bg-canvas"));
    const gl = /** @type {WebGLRenderingContext | null} */ (
        canvas.getContext("webgl") || canvas.getContext("experimental-webgl")
    );
    if (!gl) {
        return () => {};
    }

    const vsSource = `
        attribute vec2 a_pos;
        void main() {
            gl_Position = vec4(a_pos, 0.0, 1.0);
        }
    `;

    const fsSource = `
        precision highp float;
        uniform vec2 u_res;
        uniform float u_time;
        uniform vec3 u_c1;
        uniform vec3 u_c2;
        uniform vec3 u_c3;
        uniform float u_spin;
        uniform float u_contrast;

        void main() {
            float diag = length(u_res);
            float pixel_size = diag / 700.0;
            vec2 sc = floor(gl_FragCoord.xy / pixel_size) * pixel_size;
            vec2 uv = (sc - 0.5 * u_res) / diag - vec2(0.12, 0.0);
            float uv_len = length(uv);
            float speed = (u_time * 0.5 * 0.2) + 302.2;
            float angle = atan(uv.y, uv.x) + speed - 10.0 * (u_spin * uv_len + (1.0 - u_spin));
            uv = vec2(uv_len * cos(angle), uv_len * sin(angle)) * 30.0;
            float spd = u_time * 2.0;
            vec2 uv2 = vec2(uv.x + uv.y);
            for (int i = 0; i < 5; i++) {
                uv2 += sin(max(uv.x, uv.y)) + uv;
                uv += 0.5 * vec2(cos(5.1123314 + 0.353 * uv2.y + spd * 0.131121), sin(uv2.x - 0.113 * spd));
                uv -= cos(uv.x + uv.y) - sin(uv.x * 0.711 - uv.y);
            }
            float c_mod = 0.25 * u_contrast + 0.5 * u_spin + 1.2;
            float paint = min(2.0, max(0.0, length(uv) * 0.035 * c_mod));
            float c1p = max(0.0, 1.0 - c_mod * abs(1.0 - paint));
            float c2p = max(0.0, 1.0 - c_mod * abs(paint));
            float c3p = 1.0 - min(1.0, c1p + c2p);
            float bw = 0.3 / u_contrast;
            vec3 col = bw * u_c1 + (1.0 - bw) * (u_c1 * c1p + u_c2 * c2p + u_c3 * c3p);
            gl_FragColor = vec4(col, 1.0);
        }
    `;

    /**
     * Compiles a WebGL shader stage.
     * @param {number} type
     * @param {string} src
     * @returns {WebGLShader | null}
     */
    function compileShader(type, src) {
        if (!gl) return null;
        const sh = gl.createShader(type);
        if (!sh) return null;
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        return sh;
    }

    const prog = gl.createProgram();
    const vs = compileShader(gl.VERTEX_SHADER, vsSource);
    const fs = compileShader(gl.FRAGMENT_SHADER, fsSource);
    if (!prog || !vs || !fs) {
        return () => {};
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, "u_res");
    const uTime = gl.getUniformLocation(prog, "u_time");
    const uC1 = gl.getUniformLocation(prog, "u_c1");
    const uC2 = gl.getUniformLocation(prog, "u_c2");
    const uC3 = gl.getUniformLocation(prog, "u_c3");
    const uSpin = gl.getUniformLocation(prog, "u_spin");
    const uContrast = gl.getUniformLocation(prog, "u_contrast");

    const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let startTs = performance.now();
    let rafId = 0;

    /**
     * Renders a single frame of the swirl shader.
     * @param {number} now
     * @returns {void}
     */
    function drawFrame(now) {
        if (!gl) return;
        const elapsed = reduceMotionQuery.matches ? 12.0 : (now - startTs) * 0.00055;
        gl.uniform2f(uRes, canvas.width, canvas.height);
        gl.uniform1f(uTime, elapsed);
        if (isBossTheme) {
            gl.uniform3f(uC1, 0.68, 0.19, 0.25);
            gl.uniform3f(uC2, 0.32, 0.11, 0.23);
            gl.uniform3f(uC3, 0.1, 0.05, 0.09);
            gl.uniform1f(uSpin, 0.58);
            gl.uniform1f(uContrast, 2.05);
        } else {
            gl.uniform3f(uC1, 0.25, 0.56, 0.43);
            gl.uniform3f(uC2, 0.15, 0.36, 0.27);
            gl.uniform3f(uC3, 0.07, 0.19, 0.14);
            gl.uniform1f(uSpin, 0.32);
            gl.uniform1f(uContrast, 1.85);
        }
        gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    /**
     * Animation loop step when motion is enabled.
     * @param {number} now
     * @returns {void}
     */
    function tick(now) {
        rafId = 0;
        drawFrame(now);
        if (!reduceMotionQuery.matches) {
            rafId = requestAnimationFrame(tick);
        }
    }

    /**
     * Syncs rendering mode with the current `prefers-reduced-motion` state.
     * @returns {void}
     */
    function syncMotionMode() {
        if (rafId !== 0) {
            cancelAnimationFrame(rafId);
            rafId = 0;
        }
        if (reduceMotionQuery.matches) {
            drawFrame(performance.now());
        } else {
            startTs = performance.now();
            rafId = requestAnimationFrame(tick);
        }
    }

    /**
     * Resizes the WebGL viewport to match window dimensions.
     * @returns {void}
     */
    function resize() {
        if (!gl) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.floor(window.innerWidth * dpr);
        canvas.height = Math.floor(window.innerHeight * dpr);
        gl.viewport(0, 0, canvas.width, canvas.height);
        if (reduceMotionQuery.matches) {
            drawFrame(performance.now());
        }
    }

    window.addEventListener("resize", resize);
    reduceMotionQuery.addEventListener("change", syncMotionMode);
    resize();
    syncMotionMode();

    return () => {
        if (reduceMotionQuery.matches) {
            drawFrame(performance.now());
        }
    };
}

/**
 * Triggers a browser file download for the generated ISO image.
 * @param {Uint8Array} isoBytes
 * @returns {void}
 */
function triggerIsoDownload(isoBytes) {
    const buffer = new ArrayBuffer(isoBytes.byteLength);
    new Uint8Array(buffer).set(isoBytes);
    const blob = new Blob([buffer], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Balatro_PS2.iso";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}

/**
 * Runs the client-side ISO conversion pipeline for the selected Balatro archive.
 * @param {File} file
 * @returns {Promise<void>}
 */
async function handleSelectedFile(file) {
    if (!file) return;
    const pipelineBox = getRequiredEl("pipeline-box");
    const progressEl = /** @type {HTMLProgressElement} */ (getRequiredEl("iso-progress"));
    const stageLabel = getRequiredEl("progress-stage-label");
    const pctLabel = getRequiredEl("progress-percent");
    const statusHand = getRequiredEl("hud-status-hand");
    const statusLvl = getRequiredEl("hud-status-lvl");
    const btnAgain = getRequiredEl("btn-download-again");

    pipelineBox.hidden = false;
    btnAgain.hidden = true;
    progressEl.removeAttribute("value");
    statusHand.textContent = "Building ISO...";
    statusLvl.textContent = "1/5";

    /** @type {Record<string, string>} */
    const previewMap = {
        "deck_0.png": "prev-deck",
        "jokers.png": "prev-jokers",
        "blinds.png": "prev-blinds",
        "bg_swirl.png": "prev-swirl",
    };

    try {
        if (typeof JSZip === "undefined") {
            throw new Error(
                "Could not load the zip library. Check your internet connection and reload, or use Build_Balatro_PS2.bat."
            );
        }
        const isoBytes = await runBrowserIsoPipeline(file, {
            onStage(stageNum, ratio, message) {
                const pct = Math.min(100, Math.max(1, Math.round(ratio * 100)));
                progressEl.value = pct;
                pctLabel.textContent = `${pct}%`;
                stageLabel.textContent = `[${stageNum}/5] ${message}`;
                statusLvl.textContent = `${stageNum}/5`;
            },
            onPreview(name, sourceCanvas) {
                const targetId = previewMap[name];
                if (!targetId) return;
                const wrap = getRequiredEl(targetId);
                wrap.innerHTML = "";
                const clone = document.createElement("canvas");
                clone.width = sourceCanvas.width;
                clone.height = sourceCanvas.height;
                const cloneCtx = clone.getContext("2d");
                if (cloneCtx) {
                    cloneCtx.drawImage(sourceCanvas, 0, 0);
                }
                wrap.appendChild(clone);
            },
        });

        lastGeneratedIsoBytes = isoBytes;
        const sizeMb = (isoBytes.byteLength / (1024 * 1024)).toFixed(1);
        getRequiredEl("hud-iso-size").textContent = `${sizeMb} MB`;
        statusHand.textContent = "ISO Ready";
        btnAgain.hidden = false;
        triggerIsoDownload(isoBytes);
    } catch (err) {
        progressEl.value = 0;
        pctLabel.textContent = "ERROR";
        stageLabel.textContent = err instanceof Error ? err.message : String(err);
        statusHand.textContent = "Build Failed";
        statusLvl.textContent = "0/5";
    }
}

window.addEventListener("DOMContentLoaded", () => {
    const redrawSwirlOnce = initWebGlSwirlBackground();
    updateThemeIndicator();

    const fileInput = /** @type {HTMLInputElement} */ (getRequiredEl("file-input"));
    const dropZone = getRequiredEl("drop-zone");
    const pickBtn = getRequiredEl("btn-pick-file");
    const againBtn = getRequiredEl("btn-download-again");

    pickBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        fileInput.click();
    });

    dropZone.addEventListener("click", () => {
        fileInput.click();
    });

    dropZone.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileInput.click();
        }
    });

    fileInput.addEventListener("change", () => {
        if (fileInput.files && fileInput.files[0]) {
            void handleSelectedFile(fileInput.files[0]);
        }
    });

    dropZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropZone.classList.add("is-dragover");
    });

    dropZone.addEventListener("dragleave", () => {
        dropZone.classList.remove("is-dragover");
    });

    dropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropZone.classList.remove("is-dragover");
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
            void handleSelectedFile(e.dataTransfer.files[0]);
        }
    });

    againBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (lastGeneratedIsoBytes) {
            triggerIsoDownload(lastGeneratedIsoBytes);
        }
    });

    getRequiredEl("btn-toggle-theme").addEventListener("click", () => {
        isBossTheme = !isBossTheme;
        getRequiredEl("hud-blind-panel").classList.toggle("is-boss", isBossTheme);
        updateThemeIndicator();
        redrawSwirlOnce();
    });

    getRequiredEl("btn-copy-steam").addEventListener("click", async () => {
        const pathTxt = getRequiredEl("steam-path-code").textContent || "";
        try {
            await navigator.clipboard.writeText(pathTxt);
            const btnTxt = getRequiredEl("copy-btn-text");
            btnTxt.textContent = "Copied!";
            setTimeout(() => {
                btnTxt.textContent = "Copy Path";
            }, 1800);
        } catch (_err) {}
    });
});
