import { buildPs2IsoImage } from "./iso9660.js";

export function extractZipPayload(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const view = new DataView(arrayBuffer);
    if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
        return arrayBuffer;
    }
    const minSearch = Math.max(0, bytes.length - 65558);
    let eocdPos = -1;
    for (let i = bytes.length - 22; i >= minSearch; i--) {
        if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
            eocdPos = i;
            break;
        }
    }
    if (eocdPos === -1) {
        throw new Error("Arquivo inválido: assinatura LÖVE/ZIP não encontrada em Balatro.exe.");
    }
    const cdSize = view.getUint32(eocdPos + 12, true);
    const cdOffset = view.getUint32(eocdPos + 16, true);
    const actualCdStart = eocdPos - cdSize;
    const zipStart = actualCdStart - cdOffset;
    if (zipStart > 0 && zipStart < bytes.length && bytes[zipStart] === 0x50 && bytes[zipStart + 1] === 0x4b) {
        return arrayBuffer.slice(zipStart);
    }
    for (let i = 0; i < bytes.length - 4; i++) {
        if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x03 && bytes[i + 3] === 0x04) {
            return arrayBuffer.slice(i);
        }
    }
    throw new Error("Não foi possível localizar o pacote interno dentro do executável.");
}

function stripAccents(str) {
    if (!str) return "";
    return String(str).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function cleanLocLine(str, keepAccents = true) {
    let noTags = String(str || "").replace(/\{(?:[A-Za-z][^}]*)?\}/g, "");
    noTags = noTags.replace(/\{/g, "(").replace(/\}/g, ")");
    const out = keepAccents ? noTags : stripAccents(noTags);
    return out.replace(/  +/g, " ").trim();
}

function parseUnlockMap(content) {
    const result = {};
    const entryPat = /^\s{12}([jv]_[a-z0-9_]+)\s*=\s*\{([\s\S]*?)^\s{12}\},/gm;
    let em;
    while ((em = entryPat.exec(content)) !== null) {
        const k = em[1];
        const um = /unlock\s*=\s*\{([\s\S]*?)\r?\n\s+\}/.exec(em[2]);
        if (!um) continue;
        const strPat = /"([^"]*)"/g;
        const lines = [];
        let sm;
        while ((sm = strPat.exec(um[1])) !== null) {
            if (sm[1].includes("#2#")) continue;
            const cl = cleanLocLine(sm[1], true);
            if (cl) lines.push(cl);
        }
        if (lines.length > 0 && !(k in result)) {
            result[k] = lines;
        }
    }
    return result;
}

function parseChallengeLoc(content) {
    const names = {};
    const cm = /challenge_names\s*=\s*\{([\s\S]*?)\r?\n\s*\}/.exec(content);
    if (cm) {
        const np = /(c_[a-z0-9_]+)\s*=\s*"([^"]+)"/g;
        let nm;
        while ((nm = np.exec(cm[1])) !== null) {
            names[nm[1]] = cleanLocLine(nm[2], true);
        }
    }
    const rules = {};
    const rm = /v_text\s*=\s*\{([\s\S]*?)\r?\n\s{8}\},/.exec(content);
    if (rm) {
        const rp = /(ch_[cm]_[a-zA-Z0-9_]+)\s*=\s*\{([\s\S]*?)\r?\n\s+\},/g;
        let rl;
        while ((rl = rp.exec(rm[1])) !== null) {
            const rk = rl[1];
            const sp = /"([^"]*)"/g;
            const lines = [];
            let sm;
            while ((sm = sp.exec(rl[2])) !== null) {
                const cl = cleanLocLine(sm[1], true);
                if (cl) lines.push(cl);
            }
            if (lines.length > 0) rules[rk] = lines;
        }
    }
    return { names, rules };
}

function resolveUnlockVars(lines, ucStr) {
    if (!lines || lines.length === 0) return [];
    let val = "";
    if (ucStr) {
        const pats = [/count\s*=\s*(\d+)/, /chips\s*=\s*(\d+)/, /n_rounds\s*=\s*(\d+)/, /ante\s*=\s*(\d+)/, /tarot_count\s*=\s*(\d+)/, /planet_count\s*=\s*(\d+)/, /extra\s*=\s*(\d+)/];
        for (const pat of pats) {
            const mm = pat.exec(ucStr);
            if (mm) { val = mm[1]; break; }
        }
        if (!val) {
            const sm = /extra\s*=\s*'([^']+)'/.exec(ucStr);
            if (sm) val = sm[1];
        }
    }
    return lines.map(ln => ln.replace(/#1#/g, val));
}

function parseLuaLocContent(content, keepAccents = true) {
    const result = {};
    const pat = /\b([a-z]+_[a-z0-9_]+)\s*=\s*\{\s*name\s*=\s*"([^"]+)"(?:,\s*text\s*=\s*\{((?:\s*"[^"]*"\s*,?)+)\s*\})?/gs;
    let m;
    while ((m = pat.exec(content)) !== null) {
        const k = m[1];
        const name = cleanLocLine(m[2], keepAccents);
        const tblock = m[3] || "";
        const strPat = /"([^"]*)"/g;
        const lines = [];
        let sm;
        while ((sm = strPat.exec(tblock)) !== null) {
            const cl = cleanLocLine(sm[1], keepAccents);
            if (cl) lines.push(cl);
        }
        if (!result[k] || (lines.length > 0 && result[k].lines.length === 0)) {
            result[k] = { name, lines };
        }
    }
    return result;
}

function parsePtSection(ptText, sectionName) {
    const secRegex = new RegExp(`^\\s{8}${sectionName}=\\{\\r?\\n([\\s\\S]*?)^\\s{8}\\},`, "m");
    const m = secRegex.exec(ptText);
    if (!m) return {};
    const block = m[1];
    const entries = {};
    const itemPat = /^\s{12}([a-zA-Z0-9_]+)=\{\r?\n([\s\S]*?)^\s{12}\},/gm;
    let im;
    while ((im = itemPat.exec(block)) !== null) {
        const key = im[1];
        const body = im[2];
        const nm = /name="([^"]*)"/.exec(body);
        const name = nm ? stripAccents(nm[1]) : key;
        const tm = /text=\{\r?\n([\s\S]*?)\r?\n\s{16}\}/.exec(body);
        const lines = [];
        if (tm) {
            const strPat = /"([^"]*)"/g;
            let lm;
            while ((lm = strPat.exec(tm[1])) !== null) {
                const cl = cleanLocLine(lm[1], false);
                if (cl) lines.push(cl);
            }
        }
        entries[key] = { name, text: lines };
    }
    return entries;
}

function parseLuaNum(valStr) {
    const s = String(valStr).trim();
    if (s.includes("/")) {
        const parts = s.split("/");
        const a = parseFloat(parts[0]);
        const b = parseFloat(parts[1]);
        if (!isNaN(a) && !isNaN(b) && b !== 0) {
            return Math.round((a / b) * 100) / 100;
        }
    }
    if (/^-?\d+(\.\d+)?$/.test(s)) {
        return s.includes(".") ? parseFloat(s) : parseInt(s, 10);
    }
    return s.replace(/^['"]|['"]$/g, "");
}

export function generateBalatroDataJs(ptText, enText, gameLua) {
    const ptJokers = parsePtSection(ptText, "Joker");
    const ptTarots = parsePtSection(ptText, "Tarot");
    const ptPlanets = parsePtSection(ptText, "Planet");
    const ptSpectrals = parsePtSection(ptText, "Spectral");
    const ptVouchers = parsePtSection(ptText, "Voucher");
    const ptBacks = parsePtSection(ptText, "Back");
    const ptBlinds = parsePtSection(ptText, "Blind");
    const ptEnhanced = parsePtSection(ptText, "Enhanced");

    const HAND_PT = {
        "Flush Five": "Flush Five",
        "Flush House": "Flush House",
        "Five of a Kind": "Quina",
        "Straight Flush": "Straight Flush",
        "Four of a Kind": "Quadra",
        "Full House": "Full House",
        "Flush": "Flush",
        "Straight": "Sequencia",
        "Three of a Kind": "Trinca",
        "Two Pair": "Dois Pares",
        "Pair": "Par",
        "High Card": "Carta Alta"
    };
    const HAND_EN = {
        "Flush Five": "Flush Five",
        "Flush House": "Flush House",
        "Five of a Kind": "Five of a Kind",
        "Straight Flush": "Straight Flush",
        "Four of a Kind": "Four of a Kind",
        "Full House": "Full House",
        "Flush": "Flush",
        "Straight": "Straight",
        "Three of a Kind": "Three of a Kind",
        "Two Pair": "Two Pair",
        "Pair": "Pair",
        "High Card": "High Card"
    };
    const SUIT_PT = {
        Hearts: "Copas",
        Diamonds: "Ouros",
        Spades: "Espadas",
        Clubs: "Paus"
    };
    const SUIT_EN = {
        Hearts: "Hearts",
        Diamonds: "Diamonds",
        Spades: "Spades",
        Clubs: "Clubs"
    };
    const ENH_PT = {};
    for (const [k, v] of Object.entries(ptEnhanced)) ENH_PT[k] = v.name;
    const ENH_EN = {
        m_bonus: "Bonus Card", m_mult: "Mult Card", m_wild: "Wild Card",
        m_glass: "Glass Card", m_steel: "Steel Card", m_stone: "Stone Card",
        m_gold: "Gold Card", m_lucky: "Lucky Card"
    };

    const jokersList = [];
    const tarotsList = [];
    const planetsList = [];
    const spectralsList = [];
    const vouchersList = [];
    const decksList = [];
    const boostersList = [];

    const centersMatch = /self\.P_CENTERS\s*=\s*\{([\s\S]*?)self\.P_CENTER_POOLS/.exec(gameLua);
    const centersBlock = centersMatch ? centersMatch[1] : "";

    for (const rawLine of centersBlock.split(/\r?\n/)) {
        const lineS = rawLine.trim();
        const m = /^([a-z0-9_]+)\s*=\s*\{(.*)\},?$/.exec(lineS);
        if (!m) continue;
        const key = m[1];
        const props = m[2];

        const setM = /set\s*=\s*['"]([^'"]+)['"]/.exec(props);
        if (!setM) continue;
        const cSet = setM[1];

        const nameM = /name\s*=\s*['"]([^'"]+)['"]/.exec(props);
        const enName = nameM ? nameM[1] : key;

        const orderM = /order\s*=\s*(\d+)/.exec(props);
        const order = orderM ? parseInt(orderM[1], 10) : 999;

        const costM = /cost\s*=\s*(\d+)/.exec(props);
        const cost = costM ? parseInt(costM[1], 10) : 4;

        const rarityM = /rarity\s*=\s*(\d+)/.exec(props);
        const rarity = rarityM ? parseInt(rarityM[1], 10) : 1;

        const posM = /pos\s*=\s*\{\s*x\s*=\s*(\d+)\s*,\s*y\s*=\s*(\d+)\s*\}/.exec(props);
        const posX = posM ? parseInt(posM[1], 10) : 0;
        const posY = posM ? parseInt(posM[2], 10) : 0;

        const cfg = {};
        const cfgM = /config\s*=\s*\{(.*)\}/.exec(props);
        if (cfgM) {
            let cbody = cfgM[1];
            const extraM = /extra\s*=\s*\{([^}]*)\}/.exec(cbody);
            if (extraM) {
                const extraDict = {};
                const kvPat = /([a-zA-Z0-9_]+)\s*=\s*([^\s,}]+)/g;
                let kv;
                while ((kv = kvPat.exec(extraM[1])) !== null) {
                    extraDict[kv[1]] = parseLuaNum(kv[2]);
                }
                cfg.extra = extraDict;
                cbody = cbody.slice(0, extraM.index) + cbody.slice(extraM.index + extraM[0].length);
            }
            const kvPat2 = /([a-zA-Z0-9_]+)\s*=\s*(['"][^'"]+['"]|[^\s,}]+)/g;
            let kv2;
            while ((kv2 = kvPat2.exec(cbody)) !== null) {
                if (!(kv2[1] in cfg)) {
                    cfg[kv2[1]] = parseLuaNum(kv2[2]);
                }
            }
        }

        function resolveVars(cSetType, cfgObj, itemKey, isEn) {
            const handMap = isEn ? HAND_EN : HAND_PT;
            const suitMap = isEn ? SUIT_EN : SUIT_PT;
            const enhMap = isEn ? ENH_EN : ENH_PT;
            let v1 = "", v2 = "", v3 = "", v4 = "";
            const ex = cfgObj && typeof cfgObj === "object" ? cfgObj.extra : undefined;
            if (cSetType === "Joker") {
                if ("mult" in cfgObj && cfgObj.mult > 0) {
                    v1 = String(cfgObj.mult);
                } else if ("t_mult" in cfgObj) {
                    v1 = String(cfgObj.t_mult);
                    v2 = handMap[cfgObj.type || "Pair"] || cfgObj.type || "Pair";
                } else if ("t_chips" in cfgObj) {
                    v1 = String(cfgObj.t_chips);
                    v2 = handMap[cfgObj.type || "Pair"] || cfgObj.type || "Pair";
                } else if ("Xmult" in cfgObj && "type" in cfgObj) {
                    v1 = String(cfgObj.Xmult);
                    v2 = handMap[cfgObj.type || "Pair"] || cfgObj.type || "Pair";
                } else if (ex && typeof ex === "object") {
                    if ("s_mult" in ex) {
                        v1 = String(ex.s_mult);
                        v2 = suitMap[ex.suit || "Hearts"] || "Hearts";
                    } else if ("mult" in ex && "size" in ex) {
                        v1 = String(ex.mult); v2 = String(ex.size);
                    } else if ("mult" in ex && "d_remaining" in ex) {
                        v1 = String(ex.mult); v2 = String(ex.d_remaining);
                    } else if ("mult" in ex && "chips" in ex) {
                        v1 = String(ex.mult); v2 = String(ex.chips);
                    } else if ("mult" in ex && "odds" in ex) {
                        v1 = String(ex.mult); v2 = "1"; v3 = String(ex.odds);
                    } else if ("Xmult" in ex && "odds" in ex) {
                        if (itemKey === "j_bloodstone") {
                            v1 = "1"; v2 = String(ex.odds); v3 = String(ex.Xmult);
                        } else {
                            v1 = String(ex.Xmult); v2 = "1"; v3 = String(ex.odds);
                        }
                    } else if ("Xmult" in ex && "every" in ex) {
                        v1 = String(ex.Xmult); v2 = String(ex.every + 1); v3 = String(ex.every);
                    } else if ("Xmult" in ex) {
                        v1 = String(ex.Xmult);
                    } else if ("xmult" in ex) {
                        v1 = String(ex.xmult); v2 = String(ex.discards || 23); v3 = String(ex.discards || 23); v4 = "1";
                    } else if ("chips" in ex && "chip_mod" in ex) {
                        if (itemKey === "j_castle") {
                            v1 = String(ex.chip_mod); v2 = suitMap.Spades; v3 = String(ex.chips);
                        } else {
                            v1 = String(ex.chips); v2 = String(ex.chip_mod);
                        }
                    } else if ("chip_mod" in ex && "h_size" in ex) {
                        v1 = String(ex.chip_mod); v2 = String(ex.h_size);
                    } else if ("h_size" in ex && "h_mod" in ex) {
                        v1 = String(ex.h_size); v2 = String(ex.h_mod);
                    } else if ("h_size" in ex && "h_plays" in ex) {
                        v1 = String(ex.h_size); v2 = String(Math.abs(parseInt(ex.h_plays, 10)));
                    } else if ("dollars" in ex && "faces" in ex) {
                        v1 = String(ex.dollars); v2 = String(ex.faces);
                    } else if ("dollars" in ex && "odds" in ex) {
                        v1 = String(ex.dollars); v2 = "1"; v3 = String(ex.odds);
                    } else if ("dollars" in ex && "increase" in ex) {
                        v1 = String(ex.dollars); v2 = String(ex.increase);
                    } else if ("dollars" in ex && "poker_hand" in ex) {
                        v1 = String(ex.dollars); v2 = handMap[ex.poker_hand] || "High Card";
                    } else if ("mult" in ex && "dollars" in ex) {
                        v1 = String(ex.mult); v2 = String(ex.dollars); v3 = "0";
                    } else if ("hand_add" in ex) {
                        v1 = String(ex.hand_add); v2 = String(ex.discard_sub); v3 = "0";
                    } else if ("poker_hand" in ex) {
                        v1 = handMap[ex.poker_hand] || "Straight Flush";
                    }
                } else if (ex !== undefined && ex !== null) {
                    if (["j_8_ball", "j_space", "j_business", "j_hallucination"].includes(itemKey)) {
                        v1 = "1"; v2 = String(ex);
                    } else if (itemKey === "j_blackboard") {
                        v1 = String(ex); v2 = suitMap.Spades; v3 = suitMap.Clubs;
                    } else if (itemKey === "j_trousers") {
                        v1 = String(ex); v2 = handMap["Two Pair"]; v3 = "0";
                    } else if (itemKey === "j_ancient") {
                        v1 = String(ex); v2 = suitMap.Spades;
                    } else if (itemKey === "j_mail") {
                        v1 = String(ex); v2 = isEn ? "Ace" : "Ás";
                    } else if (itemKey === "j_idol") {
                        v1 = String(ex); v2 = isEn ? "Ace" : "Ás"; v3 = suitMap.Spades;
                    } else if (itemKey === "j_ramen") {
                        v1 = String(cfgObj.Xmult || 2); v2 = String(ex);
                    } else if (itemKey === "j_popcorn") {
                        v1 = String(cfgObj.mult || 20); v2 = String(ex);
                    } else if ([
                        "j_constellation", "j_vampire", "j_hologram", "j_obelisk", "j_lucky_cat",
                        "j_glass", "j_campfire", "j_throwback", "j_hit_the_road", "j_madness",
                        "j_steel_joker", "j_caino"
                    ].includes(itemKey)) {
                        v1 = String(ex); v2 = String(cfgObj.Xmult || 1);
                    } else {
                        v1 = String(ex); v2 = "0"; v3 = "0";
                    }
                } else if ("h_size" in cfgObj) {
                    v1 = String(cfgObj.d_size || cfgObj.h_size); v2 = String(cfgObj.h_size);
                } else if ("d_size" in cfgObj) {
                    v1 = String(cfgObj.d_size);
                } else {
                    v1 = "1"; v2 = "0";
                }
            } else if (cSetType === "Tarot" || cSetType === "Spectral") {
                if ("max_highlighted" in cfgObj) {
                    v1 = String(cfgObj.max_highlighted);
                    const modC = cfgObj.mod_conv || "";
                    if (modC in enhMap) v2 = enhMap[modC];
                    else if ("suit_conv" in cfgObj) v2 = suitMap[cfgObj.suit_conv] || cfgObj.suit_conv;
                    else if ("extra" in cfgObj) v2 = String(cfgObj.extra);
                } else if ("planets" in cfgObj) {
                    v1 = String(cfgObj.planets);
                } else if ("tarots" in cfgObj) {
                    v1 = String(cfgObj.tarots);
                } else if (ex && typeof ex === "object") {
                    v1 = String(ex.destroy || 5); v2 = String(ex.dollars || 20);
                } else if (ex !== undefined && ex !== null) {
                    if (itemKey === "c_wheel_of_fortune") { v1 = "1"; v2 = String(ex); }
                    else v1 = String(ex);
                }
            } else if (cSetType === "Voucher") {
                v1 = String(cfgObj.extra_disp || cfgObj.extra || 1);
            } else if (cSetType === "Back") {
                if (itemKey === "b_black") { v1 = "1"; v2 = "1"; }
                else if (itemKey === "b_blue" || itemKey === "b_red") { v1 = "1"; }
                else if (itemKey === "b_yellow") { v1 = "10"; }
                else if (itemKey === "b_green") { v1 = "2"; v2 = "1"; }
                else if (itemKey === "b_painted") { v1 = "2"; v2 = "-1"; }
                else if (itemKey === "b_plasma") { v1 = "2"; }
                else if (itemKey === "b_magic") { v1 = isEn ? "Crystal Ball" : "Bola de Cristal"; v2 = isEn ? "The Fool" : "O Tolo"; }
                else if (itemKey === "b_nebula") { v1 = isEn ? "Telescope" : "Telescópio"; v2 = "-1"; }
                else if (itemKey === "b_anaglyph") { v1 = isEn ? "Double Tag" : "Marca Dupla"; }
            } else if (cSetType === "Booster") {
                v1 = String(cfgObj.choose || 1);
                v2 = String(cfgObj.extra || 3);
            } else if (cSetType === "Tag") {
                if (itemKey === "tag_orbital") { v1 = isEn ? "Poker Hand" : "Mão de Pôquer"; v2 = "3"; }
                else if (itemKey === "tag_juggle") { v1 = "3"; }
                else if (itemKey === "tag_investment") { v1 = "25"; }
                else if (itemKey === "tag_economy") { v1 = "40"; }
                else if (itemKey === "tag_skip") { v1 = "5"; v2 = "0"; }
                else if (itemKey === "tag_top_up") { v1 = "2"; }
                else if (itemKey === "tag_garbage" || itemKey === "tag_handy") { v1 = "1"; v2 = "0"; }
                else { v1 = "1"; v2 = "0"; }
            }
            return { "1": v1, "2": v2, "3": v3, "4": v4 };
        }

        function applyVars(linesList, vmap) {
            return (linesList || []).map(ln => {
                let out = ln;
                for (const [pk, pv] of Object.entries(vmap)) out = out.replaceAll(`#${pk}#`, pv);
                return out.replace(/#\d+#/g, "1");
            }).filter(Boolean);
        }

        function formatDesc(ptEntry, cSetType) {
            if (!ptEntry) return [enName];
            return applyVars(ptEntry.text, resolveVars(cSetType, cfg, key, false));
        }

        if (cSet === "Joker") {
            const ptE = ptJokers[key] || { name: stripAccents(enName), text: [stripAccents(enName)] };
            const packedIdx = (posY > 9 ? posY - 1 : posY) * 10 + posX;
            jokersList.push({
                id: key,
                order,
                name: ptE.name,
                en_name: enName,
                desc: formatDesc(ptE, "Joker"),
                rarity,
                cost,
                sheet: 0,
                gx: packedIdx % 15,
                gy: Math.floor(packedIdx / 15),
                config: cfg
            });
        } else if (cSet === "Tarot") {
            const ptE = ptTarots[key] || { name: stripAccents(enName), text: [stripAccents(enName)] };
            tarotsList.push({
                id: key,
                order,
                name: ptE.name,
                desc: formatDesc(ptE, "Tarot"),
                cost,
                gx: posX,
                gy: posY,
                config: cfg
            });
        } else if (cSet === "Planet") {
            const ht = cfg.hand_type || "Pair";
            const ptE = ptPlanets[key] || { name: stripAccents(enName), text: [] };
            planetsList.push({
                id: key,
                order,
                name: ptE.name,
                hand_type: ht,
                hand_pt: HAND_PT[ht] || ht,
                desc: [`Sobe nivel de ${HAND_PT[ht] || ht}`, "Aumenta Fichas e Multi base"],
                cost,
                gx: posX,
                gy: posY
            });
        } else if (cSet === "Spectral") {
            const ptE = ptSpectrals[key] || { name: stripAccents(enName), text: [stripAccents(enName)] };
            spectralsList.push({
                id: key,
                order,
                name: ptE.name,
                desc: formatDesc(ptE, "Spectral"),
                cost,
                gx: posX,
                gy: posY,
                hidden: key === "c_soul" || key === "c_black_hole",
                config: cfg
            });
        } else if (cSet === "Voucher") {
            const ptE = ptVouchers[key] || { name: stripAccents(enName), text: [stripAccents(enName)] };
            vouchersList.push({
                id: key,
                order,
                name: ptE.name,
                desc: formatDesc(ptE, "Voucher"),
                cost,
                gx: posX,
                gy: posY,
                config: cfg
            });
        } else if (cSet === "Back") {
            if (key === "b_challenge") continue;
            const ptE = ptBacks[key] || { name: stripAccents(enName), text: [stripAccents(enName)] };
            decksList.push({
                id: key,
                order,
                name: ptE.name,
                desc: formatDesc(ptE, "Back"),
                gx: posX,
                gy: posY,
                back_gx: posX,
                back_gy: posY,
                config: cfg
            });
        } else if (cSet === "Booster") {
            if (key === "p_undiscovered") continue;
            boostersList.push({
                id: key,
                loc_key: key.replace(/_\d+$/, ""),
                order,
                name: enName,
                cost,
                gx: posX,
                gy: posY,
                config: cfg
            });
        }
    }

    jokersList.sort((a, b) => a.order - b.order);
    tarotsList.sort((a, b) => a.order - b.order);
    planetsList.sort((a, b) => a.order - b.order);
    spectralsList.sort((a, b) => a.order - b.order);
    vouchersList.sort((a, b) => a.order - b.order);
    decksList.sort((a, b) => a.order - b.order);
    boostersList.sort((a, b) => a.order - b.order);

    const tagsList = [];
    const tagsM = /self\.P_TAGS\s*=\s*\{([\s\S]*?)self\.P_SEALS/.exec(gameLua);
    if (tagsM) {
        for (const rawLine of tagsM[1].split(/\r?\n/)) {
            const m = /^\s*(tag_[a-z0-9_]+)\s*=\s*\{(.*)\},?$/.exec(rawLine.trim());
            if (!m || m[1] === "tag_undiscovered") continue;
            const tkey = m[1], tprops = m[2];
            const nm = /name\s*=\s*['"]([^'"]+)['"]/.exec(tprops);
            const om = /order\s*=\s*(\d+)/.exec(tprops);
            const pm = /pos\s*=\s*\{\s*x\s*=\s*(\d+)\s*,\s*y\s*=\s*(\d+)\s*\}/.exec(tprops);
            tagsList.push({
                id: tkey,
                order: om ? parseInt(om[1], 10) : 99,
                name: nm ? nm[1] : tkey,
                gx: pm ? parseInt(pm[1], 10) : 0,
                gy: pm ? parseInt(pm[2], 10) : 0,
                config: {}
            });
        }
        tagsList.sort((a, b) => a.order - b.order);
    }

    const stakesList = [];
    const stakesM = /self\.P_STAKES\s*=\s*\{([\s\S]*?)self\.P_BLINDS/.exec(gameLua);
    if (stakesM) {
        for (const rawLine of stakesM[1].split(/\r?\n/)) {
            const m = /^\s*(stake_[a-z0-9_]+)\s*=\s*\{(.*)\},?$/.exec(rawLine.trim());
            if (!m) continue;
            const skey = m[1], sprops = m[2];
            const nm = /name\s*=\s*['"]([^'"]+)['"]/.exec(sprops);
            const om = /stake_level\s*=\s*(\d+)/.exec(sprops);
            const pm = /pos\s*=\s*\{\s*x\s*=\s*(\d+)\s*,\s*y\s*=\s*(\d+)\s*\}/.exec(sprops);
            stakesList.push({
                id: skey,
                level: om ? parseInt(om[1], 10) : 1,
                name: nm ? nm[1] : skey,
                gx: pm ? parseInt(pm[1], 10) : 0,
                gy: pm ? parseInt(pm[2], 10) : 0,
                config: {}
            });
        }
        stakesList.sort((a, b) => a.level - b.level);
    }

    const blindsMatch = /self\.P_BLINDS\s*=\s*\{([\s\S]*?)self\.b_undiscovered/.exec(gameLua);
    const blindsBlock = blindsMatch ? blindsMatch[1] : "";
    const blindsList = [];
    for (const rawLine of blindsBlock.split(/\r?\n/)) {
        const lineS = rawLine.trim();
        const m = /^([a-z0-9_]+)\s*=\s*\{(.*)\},?$/.exec(lineS);
        if (!m) continue;
        const key = m[1];
        const props = m[2];
        const nameM = /name\s*=\s*['"]([^'"]+)['"]/.exec(props);
        const enName = nameM ? nameM[1] : key;
        const dollarsM = /dollars\s*=\s*(\d+)/.exec(props);
        const dollars = dollarsM ? parseInt(dollarsM[1], 10) : 5;
        const multM = /mult\s*=\s*([0-9.]+)/.exec(props);
        const mult = multM ? parseFloat(multM[1]) : 2.0;
        const posM = /pos\s*=\s*\{\s*x\s*=\s*(\d+)\s*,\s*y\s*=\s*(\d+)\s*\}/.exec(props);
        const origRow = posM ? parseInt(posM[2], 10) : 0;
        const gx = origRow % 8;
        const gy = Math.floor(origRow / 8);
        const ptB = ptBlinds[key] || { name: stripAccents(enName), text: [] };
        let descLines = ptB.text.map(ln => ln.replace(/#1#/g, "Mao mais jogada"));
        if (descLines.length === 0) {
            if (key === "bl_small") descLines = ["Blind inicial da aposta", "Sem efeito negativo"];
            else if (key === "bl_big") descLines = ["Blind intermediario", "Sem efeito negativo"];
        }
        const sdM = /suit\s*=\s*'([^']+)'/.exec(props);
        const suitDebuff = sdM ? sdM[1] : null;
        const faceDebuff = props.includes("is_face");
        blindsList.push({
            id: key,
            name: ptB.name,
            desc: descLines,
            dollars,
            mult,
            gx,
            gy,
            is_boss: key !== "bl_small" && key !== "bl_big",
            showdown: props.includes("showdown = true"),
            suit_debuff: suitDebuff,
            face_debuff: faceDebuff
        });
    }

    const pokerHandsData = [
        { id: "Flush Five",      name: "Flush Five",     chips: 160, mult: 16, l_chips: 50, l_mult: 3 },
        { id: "Flush House",     name: "Flush House",    chips: 140, mult: 14, l_chips: 40, l_mult: 4 },
        { id: "Five of a Kind",  name: "Quina",          chips: 120, mult: 12, l_chips: 35, l_mult: 3 },
        { id: "Straight Flush",  name: "Straight Flush", chips: 100, mult: 8,  l_chips: 40, l_mult: 4 },
        { id: "Four of a Kind",  name: "Quadra",         chips: 60,  mult: 7,  l_chips: 30, l_mult: 3 },
        { id: "Full House",      name: "Full House",     chips: 40,  mult: 4,  l_chips: 25, l_mult: 2 },
        { id: "Flush",           name: "Flush",          chips: 35,  mult: 4,  l_chips: 15, l_mult: 2 },
        { id: "Straight",        name: "Sequência",      chips: 30,  mult: 4,  l_chips: 30, l_mult: 3 },
        { id: "Three of a Kind", name: "Trinca",         chips: 30,  mult: 3,  l_chips: 20, l_mult: 2 },
        { id: "Two Pair",        name: "Dois Pares",     chips: 20,  mult: 2,  l_chips: 20, l_mult: 1 },
        { id: "Pair",            name: "Par",            chips: 10,  mult: 2,  l_chips: 15, l_mult: 1 },
        { id: "High Card",       name: "Carta Alta",     chips: 5,   mult: 1,  l_chips: 10, l_mult: 1 }
    ];

    const enLoc = parseLuaLocContent(enText, true);
    const ptLocAcc = parseLuaLocContent(ptText, true);
    const enUnlock = parseUnlockMap(enText);
    const ptUnlock = parseUnlockMap(ptText);
    const { names: enChNames, rules: enChRules } = parseChallengeLoc(enText);
    const { names: ptChNames, rules: ptChRules } = parseChallengeLoc(ptText);

    const unlockCondMap = {};
    for (const rawLine of centersBlock.split(/\r?\n/)) {
        const mUc = /^([jv]_[a-z0-9_]+)\s*=.*unlock_condition\s*=\s*(\{.*?\})\s*[},]/.exec(rawLine.trim());
        if (mUc) unlockCondMap[mUc[1]] = mUc[2];
    }

    const pokerHandsById = {};
    for (const h of pokerHandsData) {
        h.name_en = h.id;
        pokerHandsById[h.id] = h;
    }

    const customOverrides = {
        bl_small: {
            name: "Small Blind",
            name_en: "Small Blind",
            desc: ["Blind inicial da aposta", "Sem efeito negativo"],
            desc_en: ["Opening Ante Blind", "No negative effect"]
        },
        bl_big: {
            name: "Big Blind",
            name_en: "Big Blind",
            desc: ["Blind intermediário", "Sem efeito negativo"],
            desc_en: ["Middle Ante Blind", "No negative effect"]
        },
        bl_wheel: {
            name: "A Roda",
            name_en: "The Wheel",
            desc: ["1 em 7 cartas são", "compradas viradas para baixo"],
            desc_en: ["1 in 7 cards get", "drawn face down"]
        },
        j_arrowhead: {
            name: "Ponta de Flecha",
            name_en: "Arrowhead",
            desc: ["Cartas jogadas com", "naipe de Espadas dão", "+50 Fichas quando pontuadas"],
            desc_en: ["Played cards with", "Spade suit give", "+50 Chips when scored"]
        },
        j_onyx_agate: {
            name: "Ágata Ônix",
            name_en: "Onyx Agate",
            desc: ["Cartas jogadas com", "naipe de Paus dão", "+7 Multi quando pontuadas"],
            desc_en: ["Played cards with", "Club suit give", "+7 Mult when scored"]
        },
        j_glass: {
            name: "Curinga de Vidro",
            name_en: "Glass Joker",
            desc: ["Este Curinga ganha X0.75 Multi", "para cada Carta de Vidro", "destruída (No momento X1 Multi)"],
            desc_en: ["This Joker gains X0.75 Mult", "for every Glass Card", "that is destroyed"]
        },
        j_drivers_license: {
            name: "Carteira de Habilitação",
            name_en: "Driver's License",
            desc: ["X3 Multi se você tiver", "pelo menos 16 cartas", "aprimoradas no baralho"],
            desc_en: ["X3 Mult if you have", "at least 16 Enhanced", "cards in your full deck"]
        },
        j_diet_cola: {
            name: "Cola Diet",
            name_en: "Diet Cola",
            desc: ["Venda esta carta para", "criar uma Marca Dupla", "grátis"],
            desc_en: ["Sell this card to", "create a free", "Double Tag"]
        },
        c_cryptid: {
            name: "Criptídeo",
            name_en: "Cryptid",
            desc: ["Cria 2 cópias de", "1 carta selecionada", "na sua mão"],
            desc_en: ["Create 2 copies of", "1 selected card", "in your hand"]
        }
    };

    const sections = [
        ["POKER_HANDS", pokerHandsData, ""],
        ["DECKS", decksList, "Back"],
        ["BLINDS", blindsList, "Blind"],
        ["JOKERS", jokersList, "Joker"],
        ["TAROTS", tarotsList, "Tarot"],
        ["PLANETS", planetsList, "Planet"],
        ["SPECTRALS", spectralsList, "Spectral"],
        ["VOUCHERS", vouchersList, "Voucher"],
        ["BOOSTERS", boostersList, "Booster"],
        ["TAGS", tagsList, "Tag"],
        ["STAKES", stakesList, "Stake"]
    ];

    const outParts = [];
    for (const [varName, arr, secType] of sections) {
        for (const item of arr) {
            const itemId = item.id || "";
            const locId = item.loc_key || itemId;
            if (varName === "POKER_HANDS") {
                item.name_en = itemId;
                continue;
            }
            if ((varName === "JOKERS" || varName === "VOUCHERS") && enUnlock[itemId]) {
                const ucStr = unlockCondMap[itemId] || "";
                item.unlock_en = resolveUnlockVars(enUnlock[itemId], ucStr);
                item.unlock = resolveUnlockVars(ptUnlock[itemId] || enUnlock[itemId], ucStr);
            }
            if (itemId in customOverrides) {
                const ov = customOverrides[itemId];
                item.name = ov.name;
                item.name_en = ov.name_en;
                item.desc = ov.desc;
                item.desc_en = ov.desc_en;
                continue;
            }
            if (varName === "PLANETS") {
                const ht = item.hand_type || "Pair";
                const ph = pokerHandsById[ht] || { name: ht, name_en: ht, l_mult: 1, l_chips: 10 };
                if (ptLocAcc[itemId] && ptLocAcc[itemId].name) item.name = ptLocAcc[itemId].name;
                if (enLoc[itemId] && enLoc[itemId].name) item.name_en = enLoc[itemId].name;
                item.desc = [
                    `(nv.1) Sobe o nível de ${ph.name}`,
                    `+${ph.l_mult} Multi e +${ph.l_chips} Fichas`
                ];
                item.desc_en = [
                    `(lvl.1) Level up ${ph.name_en}`,
                    `+${ph.l_mult} Mult and +${ph.l_chips} Chips`
                ];
                continue;
            }
            if (itemId === "b_zodiac") {
                item.name = "Baralho do Zodíaco";
                item.desc = ["Comece a tentativa com", "Mercador de Tarô, Mercador", "de Planetas e Excesso"];
                item.name_en = "Zodiac Deck";
                item.desc_en = ["Start run with", "Tarot Merchant, Planet", "Merchant, and Overstock"];
                continue;
            }
            const cfgItem = item.config || {};
            const varMapPt = resolveVars(secType, cfgItem, itemId, false);
            const varMapEn = resolveVars(secType, cfgItem, itemId, true);
            if (secType === "Blind") {
                varMapPt["1"] = "Mão mais jogada";
                varMapEn["1"] = "Most played hand";
            }
            if (ptLocAcc[locId]) {
                const { name: ptNameAcc, lines: ptLinesAcc } = ptLocAcc[locId];
                if (ptNameAcc) item.name = ptNameAcc;
                if (ptLinesAcc && ptLinesAcc.length > 0) {
                    item.desc = applyVars(ptLinesAcc, varMapPt);
                }
            }
            if (enLoc[locId]) {
                const { name: enNameLoc, lines: enLines } = enLoc[locId];
                item.name_en = enNameLoc;
                if (enLines && enLines.length > 0) {
                    item.desc_en = applyVars(enLines, varMapEn);
                } else {
                    item.desc_en = item.desc || [];
                }
            } else {
                item.name_en = item.name || "";
                item.desc_en = item.desc || [];
            }
        }
        if (arr.length >= 20) {
            const compact = JSON.stringify(arr);
            outParts.push(`export const ${varName} = JSON.parse(${JSON.stringify(compact)});`);
        } else {
            outParts.push(`export const ${varName} = ${JSON.stringify(arr, null, 2)};`);
        }
    }

    const challengeIds = [
        "c_omelette_1", "c_city_1", "c_rich_1", "c_knife_1", "c_xray_1",
        "c_mad_world_1", "c_luxury_1", "c_non_perishable_1", "c_medusa_1", "c_double_nothing_1",
        "c_typecast_1", "c_inflation_1", "c_bram_poker_1", "c_fragile_1", "c_monolith_1",
        "c_blast_off_1", "c_five_card_1", "c_golden_needle_1", "c_cruelty_1", "c_jokerless_1"
    ];
    const challengesOut = challengeIds.map(cid => ({
        id: cid,
        name: ptChNames[cid] || enChNames[cid] || cid,
        name_en: enChNames[cid] || cid
    }));
    outParts.push(`export const CHALLENGES = ${JSON.stringify(challengesOut, null, 2)};`);

    const challengeRulesOut = {};
    const allRk = new Set([...Object.keys(enChRules), ...Object.keys(ptChRules)]);
    for (const rk of Array.from(allRk).sort()) {
        challengeRulesOut[rk] = {
            pt: ptChRules[rk] || enChRules[rk] || [rk],
            en: enChRules[rk] || [rk]
        };
    }
    outParts.push(`export const CHALLENGE_RULES = ${JSON.stringify(challengeRulesOut, null, 2)};`);

    const enhancementsObj = {
        m_bonus: { id: "m_bonus", name: "Carta Bônus", name_en: "Bonus Card", gx: 1, gy: 1 },
        m_mult:  { id: "m_mult",  name: "Carta Multi", name_en: "Mult Card",  gx: 2, gy: 1 },
        m_wild:  { id: "m_wild",  name: "Carta Naipe Livre", name_en: "Wild Card", gx: 3, gy: 1 },
        m_glass: { id: "m_glass", name: "Carta de Vidro", name_en: "Glass Card", gx: 5, gy: 1 },
        m_steel: { id: "m_steel", name: "Carta de Aço", name_en: "Steel Card", gx: 6, gy: 1 },
        m_stone: { id: "m_stone", name: "Carta de Pedra", name_en: "Stone Card", gx: 5, gy: 0 },
        m_gold:  { id: "m_gold",  name: "Carta Dourada", name_en: "Gold Card",  gx: 6, gy: 0 },
        m_lucky: { id: "m_lucky", name: "Carta da Sorte", name_en: "Lucky Card", gx: 4, gy: 1 }
    };
    outParts.push(`export const ENHANCEMENTS = ${JSON.stringify(enhancementsObj, null, 2)};`);
    return outParts.join("\n") + "\n";
}

function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
}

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
            src[idx + 3] = hasSemi ? (a < 12 ? 0 : a) : (a >= alphaCut ? 255 : 0);
            if (src[idx + 3] === 0) continue;
            if (x > 0 && x < w - 1 && y > 0 && y < h - 1) {
                for (let c = 0; c < 3; c++) {
                    const center = copy[idx + c];
                    const blur = (
                        copy[((y - 1) * w + x) * 4 + c] +
                        copy[((y + 1) * w + x) * 4 + c] +
                        copy[(y * w + (x - 1)) * 4 + c] +
                        copy[(y * w + (x + 1)) * 4 + c] +
                        center * 4
                    ) / 8;
                    const diff = center - blur;
                    src[idx + c] = Math.min(255, Math.max(0, Math.round(center + diff * amount)));
                }
            }
        }
    }
    ctx.putImageData(imgData, 0, 0);
}

async function canvasToUint8Array(canvas) {
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    const ab = await blob.arrayBuffer();
    return new Uint8Array(ab);
}

const PNG_CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        t[n] = c >>> 0;
    }
    return t;
})();

function pngCrc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = PNG_CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}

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

async function canvasToPalettedPngUint8Array(canvas) {
    if (typeof CompressionStream === "undefined") {
        return canvasToUint8Array(canvas);
    }
    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const rgba = ctx.getImageData(0, 0, w, h).data;
    const nPx = w * h;

    // 5-bit/ch uniform color-box quantization up to 255 non-transparent slots (index 0 reserved transparent)
    const plte = new Uint8Array(256 * 3);
    const trns = new Uint8Array(256);
    const indices = new Uint8Array(nPx);
    const buckets = new Map();

    // First check exact unique colors (lossless for clean crisp pixel art when <= 255 colors)
    const exactMap = new Map();
    let tooManyExact = false;
    for (let p = 0; p < nPx; p++) {
        const off = p * 4;
        const a = rgba[off + 3];
        if (a < 8) continue;
        const key = (((rgba[off] << 24) | (rgba[off + 1] << 16) | (rgba[off + 2] << 8) | a) >>> 0);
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
            if (a < 8) { indices[p] = 0; continue; }
            const key = (((rgba[off] << 24) | (rgba[off + 1] << 16) | (rgba[off + 2] << 8) | a) >>> 0);
            indices[p] = exactMap.get(key) || 0;
        }
    } else {
        // Weighted histogram binning (quantize shift 3 bits/ch -> merge most populated down to 255)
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
            if (a < 8) { indices[p] = 0; continue; }
            let bestCi = 1;
            let bestDist = 1e12;
            const r = rgba[off], g = rgba[off + 1], b = rgba[off + 2];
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
    const writer = cs.writable.getWriter();
    writer.write(raw);
    writer.close();
    const idat = new Uint8Array(await new Response(cs.readable).arrayBuffer());

    const ihdr = new Uint8Array(13);
    const iv = new DataView(ihdr.buffer);
    iv.setUint32(0, w, false);
    iv.setUint32(4, h, false);
    ihdr[8] = 8; // bit depth 8
    ihdr[9] = 3; // color type PALETTE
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

async function loadZipImage(zip, relPath) {
    const entry = zip.file(relPath);
    if (!entry) throw new Error(`Textura ausente no arquivo: ${relPath}`);
    const u8 = await entry.async("uint8array");
    const blob = new Blob([u8], { type: "image/png" });
    return await createImageBitmap(blob);
}

function drawSharpenedGrid(srcBmp, cols, rows, tw, th, preserveAlpha = false) {
    const outCanvas = makeCanvas(cols * tw, rows * th);
    const outCtx = outCanvas.getContext("2d");
    const srcTw = Math.floor(srcBmp.width / cols);
    const srcTh = Math.floor(srcBmp.height / rows);
    const tileCanvas = makeCanvas(tw, th);
    const tileCtx = tileCanvas.getContext("2d", { willReadFrequently: true });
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

function renderBalatroShaderQuadrantToData(ctx, qx, qy, size, c1, c2, c3, contrast, spinAmount, timeVal, spinTimeVal) {
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;
    const diag = Math.hypot(size, size);
    const speed0 = (spinTimeVal * 0.5 * 0.2) + 302.2;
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
            data[idx]     = Math.min(255, Math.max(0, Math.round(baseW * c1[0] + remW * (c1[0] * c1p + c2[0] * c2p + c3[0] * c3p))));
            data[idx + 1] = Math.min(255, Math.max(0, Math.round(baseW * c1[1] + remW * (c1[1] * c1p + c2[1] * c2p + c3[1] * c3p))));
            data[idx + 2] = Math.min(255, Math.max(0, Math.round(baseW * c1[2] + remW * (c1[2] * c1p + c2[2] * c2p + c3[2] * c3p))));
            data[idx + 3] = 255;
        }
    }
    ctx.putImageData(imgData, qx, qy);
}

export async function buildAllTexturesInBrowser(zip, onPreview) {
    const TILE_W = 36, TILE_H = 48;
    const JOKER_W = 34, JOKER_H = 50;
    const SHOP_W = 38, SHOP_H = 52;
    const TAROT_W = 32, TAROT_H = 42;
    const DECK_W = 50, DECK_H = 68;
    const BLIND_W = 44;

    const enhSrc = await loadZipImage(zip, "resources/textures/1x/Enhancers.png");
    const deckSrc = await loadZipImage(zip, "resources/textures/1x/8BitDeck.png");
    const deckHcSrc = zip.file("resources/textures/1x/8BitDeck_opt2.png")
        ? await loadZipImage(zip, "resources/textures/1x/8BitDeck_opt2.png")
        : deckSrc;

    const workTile = makeCanvas(71, 95);
    const workCtx = workTile.getContext("2d", { willReadFrequently: true });
    const cardCanvas = makeCanvas(DECK_W, DECK_H);
    const cardCtx = cardCanvas.getContext("2d", { willReadFrequently: true });

    function buildDeckPair(srcBmp) {
        const d0Canvas = makeCanvas(7 * DECK_W, 4 * DECK_H);
        const d0Ctx = d0Canvas.getContext("2d");
        const d1Canvas = makeCanvas(7 * DECK_W, 4 * DECK_H);
        const d1Ctx = d1Canvas.getContext("2d");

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

        const backCoords = [[0, 0], [0, 2], [2, 2], [5, 0]];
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
    const tarotsCanvas = drawSharpenedGrid(await loadZipImage(zip, "resources/textures/1x/Tarots.png"), 10, 6, TAROT_W, TAROT_H);
    const soulTile = makeCanvas(TAROT_W, TAROT_H);
    const soulTileCtx = soulTile.getContext("2d", { willReadFrequently: true });
    soulTileCtx.imageSmoothingEnabled = true;
    soulTileCtx.imageSmoothingQuality = "high";
    soulTileCtx.drawImage(enhSrc, 0, 95, 71, 95, 0, 0, TAROT_W, TAROT_H);
    applyUnsharpAndThresholdAlpha(soulTileCtx, TAROT_W, TAROT_H, 0.45, 96);
    tarotsCanvas.getContext("2d").drawImage(soulTile, 9 * TAROT_W, 5 * TAROT_H);
    const vouchersCanvas = drawSharpenedGrid(await loadZipImage(zip, "resources/textures/1x/Vouchers.png"), 9, 4, SHOP_W, SHOP_H);
    const boostersCanvas = drawSharpenedGrid(await loadZipImage(zip, "resources/textures/1x/boosters.png"), 4, 9, SHOP_W, SHOP_H);
    const tagsCanvas = drawSharpenedGrid(await loadZipImage(zip, "resources/textures/1x/tags.png"), 6, 5, 34, 34);
    const stickersCanvas = drawSharpenedGrid(await loadZipImage(zip, "resources/textures/1x/stickers.png"), 5, 3, JOKER_W, JOKER_H);
    const chipsCanvas = drawSharpenedGrid(await loadZipImage(zip, "resources/textures/1x/chips.png"), 5, 2, 32, 32);

    const jokersSrc = await loadZipImage(zip, "resources/textures/1x/Jokers.png");
    const soulOverlays = {
        "0,0": [0, 9],
        "4,12": [2, 9],
        "3,8": [3, 9],
        "4,8": [4, 9],
        "5,8": [5, 9],
        "6,8": [6, 9],
        "7,8": [7, 9]
    };
    const jokersCanvas = makeCanvas(15 * JOKER_W, 10 * JOKER_H);
    const jokersCtx = jokersCanvas.getContext("2d");
    const jTile = makeCanvas(JOKER_W, JOKER_H);
    const jTileCtx = jTile.getContext("2d", { willReadFrequently: true });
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
    const logoCtx = logoCanvas.getContext("2d");
    logoCtx.imageSmoothingEnabled = true;
    logoCtx.imageSmoothingQuality = "high";
    logoCtx.drawImage(logoSrc, 0, 0, 260, 168);

    const blindsSrc2x = await loadZipImage(zip, "resources/textures/2x/BlindChips.png");
    const blindsCanvas = makeCanvas(8 * BLIND_W, 4 * BLIND_W);
    const blindsCtx = blindsCanvas.getContext("2d");
    const bTile = makeCanvas(BLIND_W, BLIND_W);
    const bTileCtx = bTile.getContext("2d", { willReadFrequently: true });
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
    const bgCtx = bgCanvas.getContext("2d");
    renderBalatroShaderQuadrantToData(bgCtx, 0, 0, 128, [254, 95, 85], [0, 157, 255], [22, 30, 38], 2.1, 0.55, 14.2, 18.5);
    renderBalatroShaderQuadrantToData(bgCtx, 128, 0, 128, [66, 146, 110], [38, 92, 68], [19, 48, 36], 1.95, 0.35, 21.6, 11.0);
    renderBalatroShaderQuadrantToData(bgCtx, 0, 128, 128, [175, 50, 64], [82, 28, 58], [26, 12, 24], 2.1, 0.62, 31.4, 24.0);
    renderBalatroShaderQuadrantToData(bgCtx, 128, 128, 128, [54, 118, 98], [30, 68, 60], [16, 36, 34], 1.95, 0.35, 9.8, 15.0);
    if (onPreview) onPreview("bg_swirl.png", bgCanvas);

    return [
        { path: "textures/deck_0.png",    data: await canvasToPalettedPngUint8Array(deck0Canvas) },
        { path: "textures/deck_1.png",    data: await canvasToPalettedPngUint8Array(deck1Canvas) },
        { path: "textures/deck_hc_0.png", data: await canvasToPalettedPngUint8Array(deckHc0Canvas) },
        { path: "textures/deck_hc_1.png", data: await canvasToPalettedPngUint8Array(deckHc1Canvas) },
        { path: "textures/enhancers.png", data: await canvasToPalettedPngUint8Array(enhancersCanvas) },
        { path: "textures/tarots.png",    data: await canvasToPalettedPngUint8Array(tarotsCanvas) },
        { path: "textures/vouchers.png",  data: await canvasToPalettedPngUint8Array(vouchersCanvas) },
        { path: "textures/boosters.png",  data: await canvasToPalettedPngUint8Array(boostersCanvas) },
        { path: "textures/tags.png",      data: await canvasToPalettedPngUint8Array(tagsCanvas) },
        { path: "textures/stickers.png",  data: await canvasToPalettedPngUint8Array(stickersCanvas) },
        { path: "textures/chips.png",     data: await canvasToPalettedPngUint8Array(chipsCanvas) },
        { path: "textures/jokers.png",    data: await canvasToPalettedPngUint8Array(jokersCanvas) },
        { path: "textures/logo.png",      data: await canvasToPalettedPngUint8Array(logoCanvas) },
        { path: "textures/blinds.png",    data: await canvasToPalettedPngUint8Array(blindsCanvas) },
        { path: "textures/bg_swirl.png",  data: await canvasToPalettedPngUint8Array(bgCanvas) }
    ];
}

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
            if ((maxAbs >> (12 - s)) <= 7) {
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

async function decodeAndEncodeOgg(audioCtx, oggUint8, targetSr, maxSec, loop, volume) {
    const copyBuf = oggUint8.buffer.slice(oggUint8.byteOffset, oggUint8.byteOffset + oggUint8.byteLength);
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
            const fOut = 1.0 - (i / fadeLen);
            pcm[i] = Math.round(pcm[i] * fIn);
            pcm[pcm.length - fadeLen + i] = Math.round(pcm[pcm.length - fadeLen + i] * fOut);
        }
    }
    return encodePcmToAdpBytes(pcm, targetSr, loop);
}

export async function buildAllSoundsInBrowser(zip, onSubProgress) {
    const sfxList = [
        "button", "cancel", "card1", "card3", "cardSlide1", "cardFan2",
        "chips1", "chips2", "coin1", "coin3", "crumple1", "foil1",
        "generic1", "glass1", "highlight1", "highlight2", "holo1",
        "multhit1", "multhit2", "negative", "other1", "paper1",
        "polychrome1", "slice1", "tarot1", "tarot2", "timpani",
        "whoosh", "whoosh1", "win"
    ];
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const audioCtx = new AudioCtx();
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

        const m1 = await zip.file("resources/sounds/music1.ogg").async("uint8array");
        outFiles.push({
            path: "sounds/music1.adp",
            data: await decodeAndEncodeOgg(audioCtx, m1, 12000, 64, true, 0.48)
        });
        done++;
        if (onSubProgress) onSubProgress(done / total, "music1.adp");

        const m4 = await zip.file("resources/sounds/music4.ogg").async("uint8array");
        outFiles.push({
            path: "sounds/music4.adp",
            data: await decodeAndEncodeOgg(audioCtx, m4, 12000, 52, true, 0.48)
        });
        done++;
        if (onSubProgress) onSubProgress(done / total, "music4.adp");

        outFiles.push({
            path: "sounds/silence.adp",
            data: encodePcmToAdpBytes(new Int32Array(28 * 4), 12000, false)
        });
        done++;
        if (onSubProgress) onSubProgress(1.0, "silence.adp");
    } finally {
        if (audioCtx.close) await audioCtx.close();
    }
    return outFiles;
}

async function fetchRepoBinary(relUrl) {
    const res = await fetch(relUrl);
    if (!res.ok) throw new Error(`Falha ao carregar recurso do repositório: ${relUrl}`);
    return new Uint8Array(await res.arrayBuffer());
}

export async function runBrowserIsoPipeline(fileBlob, callbacks) {
    const { onStage, onPreview } = callbacks;

    onStage(1, 0.08, "Lendo arquivo Balatro.exe e localizando pacote LÖVE...");
    const rawAb = await fileBlob.arrayBuffer();
    const zipSlice = extractZipPayload(rawAb);
    const zip = await window.JSZip.loadAsync(zipSlice);

    if (!zip.file("game.lua") || !zip.file("resources/textures/1x/Jokers.png")) {
        throw new Error("O arquivo selecionado não parece ser uma cópia válida de Balatro.exe.");
    }

    onStage(1, 0.16, "Baixando runtime PlayStation 2 (AthenaEnv MIPS R5900)...");
    const [elfBytes, iniBytes, cnfBytes, padsBytes, mainJsBytes, fontBytes] = await Promise.all([
        fetchRepoBinary("./runtime/athena.elf"),
        fetchRepoBinary("./runtime/athena.ini"),
        fetchRepoBinary("./runtime/SYSTEM.CNF"),
        fetchRepoBinary("./runtime/pads_sheet.png"),
        fetchRepoBinary("./src/main.js"),
        zip.file("resources/fonts/m6x11plus.ttf").async("uint8array")
    ]);

    onStage(2, 0.26, "Extraindo game.lua e tabelas de tradução (PT-BR / EN-US)...");
    const [ptText, enText, gameLua] = await Promise.all([
        zip.file("localization/pt_BR.lua").async("string"),
        zip.file("localization/en-us.lua").async("string"),
        zip.file("game.lua").async("string")
    ]);
    const dataJsStr = generateBalatroDataJs(ptText, enText, gameLua);
    const dataJsBytes = new TextEncoder().encode(dataJsStr);

    onStage(3, 0.42, "Otimizando atlas de cartas para VRAM da GS (512x512) e sintetizando shader...");
    const texEntries = await buildAllTexturesInBrowser(zip, onPreview);

    onStage(4, 0.58, "Convertendo efeitos sonoros e trilha para SPU2 Hardware ADPCM (.adp)...");
    const sndEntries = await buildAllSoundsInBrowser(zip, (ratio, sfxName) => {
        onStage(4, 0.58 + ratio * 0.30, `Codificando áudio SPU2 ADPCM: ${sfxName}`);
    });

    onStage(5, 0.92, "Masterizando imagem de disco PlayStation 2 (ISO-9660 + Joliet + RockRidge)...");
    const allFiles = [
        { path: "BALATRO.ELF", data: elfBytes },
        { path: "athena.elf", data: elfBytes },
        { path: "athena.ini", data: iniBytes },
        { path: "SYSTEM.CNF", data: cnfBytes },
        { path: "main.js", data: mainJsBytes },
        { path: "balatro_data.js", data: dataJsBytes },
        { path: "fonts/m6x11plus.ttf", data: fontBytes },
        { path: "textures/pads_sheet.png", data: padsBytes },
        ...texEntries,
        ...sndEntries
    ];

    const isoUint8 = buildPs2IsoImage(allFiles);
    onStage(5, 1.0, `ISO gerada com sucesso (${Math.round(isoUint8.byteLength / 1024)} KB)!`);
    return isoUint8;
}
