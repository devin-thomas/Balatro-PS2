import { runBrowserIsoPipeline } from "./builder.js";

const I18N = {
    PT: {
        blindTitle: "PlayStation 2 Edition",
        targetCaption: "Resolução & Alvo",
        rewardCaption: "para rodar a 60 FPS $$$",
        isoSizeLine1: "Tamanho",
        isoSizeLine2: "da ISO",
        statusReady: "Pronto na Mesa",
        statusBuilding: "Compilando ISO",
        statusDone: "ISO Finalizada!",
        chipsLabel: "VRAM GS",
        multLabel: "TAXA",
        langBtnTop: "Idioma",
        themeBtnTop: "Mesa",
        themeFelt: "Verde",
        themeBoss: "Boss",
        jokersStat: "Curingas",
        decksStat: "Baralhos",
        anteStat: "Aposta",
        verStat: "Build",
        card1Title: "Atlas HD",
        card1TipTitle: "Curingas 34x50 & Cartas 50x68",
        card1TipBody: "Reempacota os 150 Curingas em grade 15x10 com filtro UnsharpMask para caber nos 4 MB de VRAM do PS2.",
        card2Title: "Áudio .ADP",
        card2TipTitle: "Streaming SPU2 4-bit ADPCM",
        card2TipBody: "Converte os arquivos .ogg direto no navegador via WebAudio para blocos ADPCM nativos do PS2.",
        card3Title: "60 FPS",
        card3TipTitle: "PCSX2 & PS2 Real (OPL)",
        card3TipBody: "Engine escrita sob medida para o Emotion Engine, mantendo 60 quadros por segundo estáveis na mesa.",
        card4Title: "Zero Risco",
        card4TipTitle: "Processamento 100% no Navegador",
        card4TipBody: "Nenhum arquivo proprietário é hospedado ou enviado para servidores. Sua ISO é montada localmente na RAM.",
        repoCardTitle: "Código",
        relCardTitle: "Builder ZIP",
        mainHeading: "CRIADOR DE ISO - BALATRO PLAYSTATION 2",
        mainSub: "Transforme o seu Balatro.exe original da Steam em um disco de PlayStation 2 pronto para PCSX2 ou OPL - direto no navegador, sem instalar Python nem FFmpeg.",
        steamPathLabel: "Pasta padrão da Steam:",
        copyPathBtn: "Copiar Caminho",
        copiedBtn: "Copiado!",
        dropTitle: "Arraste o seu Balatro.exe aqui na mesa",
        dropDesc: "Ou clique para escolher o arquivo Balatro.exe (da pasta da Steam) no seu computador ou celular.",
        pickFileBtn: "Selecionar Balatro.exe",
        downloadAgainBtn: "Baixar Balatro_PS2.iso Novamente",
        ctrlCrossTitle: "Marcar / Comprar",
        ctrlCrossSub: "Seleciona até 5 cartas ou compra item",
        ctrlSquareTitle: "Jogar Mão / Loja",
        ctrlSquareSub: "Pontua a mão ou atualiza a loja ($5)",
        ctrlCircleTitle: "Descartar / Vender",
        ctrlCircleSub: "Descarta cartas ou vende Curinga",
        ctrlTriTitle: "Ordenar / Avançar",
        ctrlTriSub: "Alterna Valor/Naipe ou fecha a loja",
        ctrlL1Title: "Curingas & Tarô",
        ctrlL1Sub: "Navega nos slots do topo para usar/mover",
        ctrlR2Title: "Info da Run",
        ctrlR2Sub: "Consulta níveis das mãos de pôquer",
        barSelect: "Selecionar Balatro.exe",
        barGenerate: "Gerar Balatro_PS2.iso",
        barCrt: "Alternar Mesa / Boss",
        barLang: "PT-BR / EN-US",
        legalFooter: "Fan-port não-oficial por BruxinCore • Exige cópia original de Balatro (LocalThunk / Playstack)"
    },
    EN: {
        blindTitle: "PlayStation 2 Edition",
        targetCaption: "Resolution & Target",
        rewardCaption: "locked at 60 FPS $$$",
        isoSizeLine1: "Output",
        isoSizeLine2: "ISO Size",
        statusReady: "Ready on Table",
        statusBuilding: "Building ISO...",
        statusDone: "ISO Completed!",
        chipsLabel: "GS VRAM",
        multLabel: "FPS",
        langBtnTop: "Language",
        themeBtnTop: "Table",
        themeFelt: "Felt",
        themeBoss: "Boss",
        jokersStat: "Jokers",
        decksStat: "Decks",
        anteStat: "Ante",
        verStat: "Build",
        card1Title: "HD Atlas",
        card1TipTitle: "34x50 Jokers & 50x68 Cards",
        card1TipBody: "Repacks all 150 Jokers into a 15x10 unsharp-masked sheet fitting inside a single 512x512 GS VRAM buffer.",
        card2Title: "SPU2 .ADP",
        card2TipTitle: "4-bit SPU2 Hardware ADPCM",
        card2TipBody: "Decodes .ogg audio in your browser via WebAudio and encodes native PS2 SPU2 ADPCM hardware streams.",
        card3Title: "60 FPS",
        card3TipTitle: "PCSX2 & Retail PS2 (OPL)",
        card3TipBody: "Custom PlayStation 2 engine built for the MIPS R5900 Emotion Engine at a locked 60 frames per second.",
        card4Title: "Zero Risk",
        card4TipTitle: "100% Client-Side Browser Build",
        card4TipBody: "Zero proprietary assets are hosted or uploaded. Your ISO is mastered locally inside your browser RAM.",
        repoCardTitle: "Source",
        relCardTitle: "Builder ZIP",
        mainHeading: "BALATRO PLAYSTATION 2 - WEB ISO BUILDER",
        mainSub: "Convert your legal Steam Balatro.exe into a bootable PlayStation 2 disc image for PCSX2 or OPL - directly in your browser, with zero Python or FFmpeg setup.",
        steamPathLabel: "Default Steam folder:",
        copyPathBtn: "Copy Steam Path",
        copiedBtn: "Copied!",
        dropTitle: "Drop your Balatro.exe onto the table",
        dropDesc: "Or click below to pick Balatro.exe (from your Steam folder) on your PC or Android device.",
        pickFileBtn: "Select Balatro.exe",
        downloadAgainBtn: "Download Balatro_PS2.iso Again",
        ctrlCrossTitle: "Select / Buy",
        ctrlCrossSub: "Select up to 5 cards or buy shop item",
        ctrlSquareTitle: "Play Hand / Reroll",
        ctrlSquareSub: "Score selected hand or reroll shop ($5)",
        ctrlCircleTitle: "Discard / Sell",
        ctrlCircleSub: "Discard selected cards or sell Joker",
        ctrlTriTitle: "Sort / Next Round",
        ctrlTriSub: "Toggle Rank/Suit sort or leave shop",
        ctrlL1Title: "Jokers & Tarot",
        ctrlL1Sub: "Focus top trays to reorder, use, or sell",
        ctrlR2Title: "Run Info",
        ctrlR2Sub: "View poker hand levels and stats",
        barSelect: "Select Balatro.exe",
        barGenerate: "Build Balatro_PS2.iso",
        barCrt: "Toggle Felt / Boss",
        barLang: "PT-BR / EN-US",
        legalFooter: "Unofficial fan-port by BruxinCore • Requires a legal copy of Balatro (LocalThunk / Playstack)"
    }
};

let currentLang = "PT";
let isBossTheme = false;
let lastGeneratedIsoBytes = null;

function applyTranslations() {
    const dict = I18N[currentLang];
    document.documentElement.lang = currentLang === "EN" ? "en" : "pt-BR";
    document.getElementById("lang-indicator").textContent = currentLang === "EN" ? "EN-US" : "PT-BR";
    document.getElementById("theme-indicator").textContent = isBossTheme ? dict.themeBoss : dict.themeFelt;

    const nodes = document.querySelectorAll("[data-i18n]");
    for (const el of nodes) {
        const key = el.getAttribute("data-i18n");
        if (dict[key]) {
            el.textContent = dict[key];
        }
    }
}

function initWebGlSwirlBackground() {
    const canvas = document.getElementById("bg-canvas");
    const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (!gl) return;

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

    function compileShader(type, src) {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        return sh;
    }

    const prog = gl.createProgram();
    gl.attachShader(prog, compileShader(gl.VERTEX_SHADER, vsSource));
    gl.attachShader(prog, compileShader(gl.FRAGMENT_SHADER, fsSource));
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

    function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.floor(window.innerWidth * dpr);
        canvas.height = Math.floor(window.innerHeight * dpr);
        gl.viewport(0, 0, canvas.width, canvas.height);
    }
    window.addEventListener("resize", resize);
    resize();

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let startTs = performance.now();

    function render(now) {
        const elapsed = reducedMotion.matches ? 12.0 : (now - startTs) * 0.00055;
        gl.uniform2f(uRes, canvas.width, canvas.height);
        gl.uniform1f(uTime, elapsed);
        if (isBossTheme) {
            gl.uniform3f(uC1, 0.68, 0.19, 0.25);
            gl.uniform3f(uC2, 0.32, 0.11, 0.23);
            gl.uniform3f(uC3, 0.10, 0.05, 0.09);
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
        requestAnimationFrame(render);
    }
    requestAnimationFrame(render);
}

function triggerIsoDownload(isoBytes) {
    const blob = new Blob([isoBytes], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Balatro_PS2.iso";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function handleSelectedFile(file) {
    if (!file) return;
    const pipelineBox = document.getElementById("pipeline-box");
    const progressEl = document.getElementById("iso-progress");
    const stageLabel = document.getElementById("progress-stage-label");
    const pctLabel = document.getElementById("progress-percent");
    const statusHand = document.getElementById("hud-status-hand");
    const btnAgain = document.getElementById("btn-download-again");

    pipelineBox.hidden = false;
    btnAgain.hidden = true;
    progressEl.removeAttribute("value");
    statusHand.textContent = I18N[currentLang].statusBuilding;

    const previewMap = {
        "deck_0.png": "prev-deck",
        "jokers.png": "prev-jokers",
        "blinds.png": "prev-blinds",
        "bg_swirl.png": "prev-swirl"
    };

    try {
        const isoBytes = await runBrowserIsoPipeline(file, {
            onStage(stageNum, ratio, message) {
                const pct = Math.min(100, Math.max(1, Math.round(ratio * 100)));
                progressEl.value = pct;
                pctLabel.textContent = `${pct}%`;
                stageLabel.textContent = `[${stageNum}/5] ${message}`;
                document.getElementById("hud-status-lvl").textContent = `nv.${stageNum}`;
            },
            onPreview(name, sourceCanvas) {
                const targetId = previewMap[name];
                if (!targetId) return;
                const wrap = document.getElementById(targetId);
                wrap.innerHTML = "";
                const clone = document.createElement("canvas");
                clone.width = sourceCanvas.width;
                clone.height = sourceCanvas.height;
                clone.getContext("2d").drawImage(sourceCanvas, 0, 0);
                wrap.appendChild(clone);
            }
        });

        lastGeneratedIsoBytes = isoBytes;
        const sizeMb = (isoBytes.byteLength / (1024 * 1024)).toFixed(1);
        document.getElementById("hud-iso-size").textContent = `${sizeMb} MB`;
        statusHand.textContent = I18N[currentLang].statusDone;
        btnAgain.hidden = false;
        triggerIsoDownload(isoBytes);
    } catch (err) {
        progressEl.value = 0;
        pctLabel.textContent = "ERRO";
        stageLabel.textContent = err.message || String(err);
        statusHand.textContent = I18N[currentLang].statusReady;
    }
}

window.addEventListener("DOMContentLoaded", () => {
    initWebGlSwirlBackground();
    applyTranslations();

    const fileInput = document.getElementById("file-input");
    const dropZone = document.getElementById("drop-zone");
    const pickBtn = document.getElementById("btn-pick-file");
    const againBtn = document.getElementById("btn-download-again");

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
            handleSelectedFile(fileInput.files[0]);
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
            handleSelectedFile(e.dataTransfer.files[0]);
        }
    });

    againBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (lastGeneratedIsoBytes) {
            triggerIsoDownload(lastGeneratedIsoBytes);
        }
    });

    document.getElementById("btn-toggle-lang").addEventListener("click", () => {
        currentLang = currentLang === "PT" ? "EN" : "PT";
        applyTranslations();
    });

    document.getElementById("btn-toggle-theme").addEventListener("click", () => {
        isBossTheme = !isBossTheme;
        document.getElementById("hud-blind-panel").classList.toggle("is-boss", isBossTheme);
        applyTranslations();
    });

    document.getElementById("btn-copy-steam").addEventListener("click", async () => {
        const pathTxt = document.getElementById("steam-path-code").textContent;
        try {
            await navigator.clipboard.writeText(pathTxt);
            const btnTxt = document.getElementById("copy-btn-text");
            btnTxt.textContent = I18N[currentLang].copiedBtn;
            setTimeout(() => {
                btnTxt.textContent = I18N[currentLang].copyPathBtn;
            }, 1800);
        } catch (_) {}
    });
});
