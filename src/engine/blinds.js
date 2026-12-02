// Blind selection, boss mechanics, and debuff rules (blinds.rs).

import {
    SUITS,
    cardIsSuitBypassDebuff,
    cardIsFaceFromBoss,
    levelUpHand,
} from "./cards.js";
import { BLIND_DEFS, BLIND_BY_ID } from "./items_data.js";
import { getBlindAmountAt } from "./stakes.js";

export const BOSS_DEFS = BLIND_DEFS.filter(b => b.isBoss);

export function getNewBoss(rng, bossesUsed, ante, winAnte, bannedKeys) {
    const w = winAnte || 8;
    const anteClamped = Math.max(1, ante);
    const eligible = [];
    for (let i = 0; i < BOSS_DEFS.length; i++) {
        const b = BOSS_DEFS[i];
        if (bannedKeys && bannedKeys[b.id]) continue;
        let ok = false;
        if (!b.showdown) {
            ok = b.bossMin <= anteClamped && (anteClamped % w !== 0 || ante < 2);
        } else {
            ok = ante % w === 0 && ante >= 2;
        }
        if (ok) eligible.push(b.id);
    }

    let minUse = 1e9;
    for (let i = 0; i < eligible.length; i++) {
        const u = bossesUsed[eligible[i]] || 0;
        if (u < minUse) minUse = u;
    }
    const filtered = eligible.filter(k => (bossesUsed[k] || 0) <= minUse);
    filtered.sort();
    const idx = rng.randomRange("boss", 1, filtered.length) - 1;
    const chosen = filtered[idx];
    bossesUsed[chosen] = (bossesUsed[chosen] || 0) + 1;
    return chosen;
}

export function getBlindChipsRequirement(blindProto, ante, stakeScaling, anteScaling) {
    return getBlindAmountAt(ante, stakeScaling) * blindProto.mult * (anteScaling || 1.0);
}

export function createActiveBlind(blindId, ante, stakeScaling, anteScaling) {
    const proto = BLIND_BY_ID[blindId] || BLIND_BY_ID["bl_small"];
    return {
        id: proto.id,
        proto: proto,
        chips: getBlindChipsRequirement(proto, ante, stakeScaling, anteScaling),
        disabled: false,
        triggered: false,
        prepped: proto.id !== "bl_fish",
        eyeHands: Object.create(null),
        onlyHand: null,
        discardsSub: 0,
        handsSub: 0,
    };
}

export function modifyHandForBlind(blind, mult, handChips) {
    if (!blind || blind.disabled) return { mult, handChips, modded: false };
    if (blind.id === "bl_flint") {
        blind.triggered = true;
        return {
            mult: Math.max(1, Math.floor(mult * 0.5 + 0.5)),
            handChips: Math.max(0, Math.floor(handChips * 0.5 + 0.5)),
            modded: true,
        };
    }
    return { mult, handChips, modded: false };
}

export function debuffHandForBlind(blind, playedCount, handType, handsTable, dollarsRef, mostPlayed) {
    if (!blind || blind.disabled) return false;
    blind.triggered = false;
    const deb = blind.proto.debuff;
    if (deb && deb.minCards && playedCount < deb.minCards) {
        blind.triggered = true;
        return true;
    }
    if (blind.id === "bl_eye") {
        if (blind.eyeHands[handType]) {
            blind.triggered = true;
            return true;
        }
        blind.eyeHands[handType] = true;
    }
    if (blind.id === "bl_mouth") {
        if (blind.onlyHand && blind.onlyHand !== handType) {
            blind.triggered = true;
            return true;
        }
        blind.onlyHand = handType;
    }
    if (blind.id === "bl_arm") {
        blind.triggered = false;
        if (handsTable[handType] && handsTable[handType].level > 1) {
            blind.triggered = true;
            levelUpHand(handsTable, handType, -1);
        }
    }
    if (blind.id === "bl_ox") {
        blind.triggered = false;
        if (handType === mostPlayed) {
            blind.triggered = true;
            dollarsRef.value = 0;
        }
    }
    return false;
}

export function isCardDebuffedByBlind(blind, card, pareidolia, smeared) {
    if (!blind || blind.disabled) return false;
    const deb = blind.proto.debuff;
    if (deb) {
        if (deb.suit && cardIsSuitBypassDebuff(card, deb.suit, smeared)) return true;
        if (deb.face && cardIsFaceFromBoss(card, pareidolia)) return true;
    }
    if (blind.id === "bl_pillar" && card.playedThisAnte) return true;
    if (blind.id === "bl_final_leaf") return true;
    return false;
}

export function stayFlippedByBlind(blind, rng, card, handsPlayedRound, discardsUsedRound, probNormal, pareidolia) {
    if (!blind || blind.disabled) return false;
    if (blind.id === "bl_wheel" && rng.random("wheel") < probNormal / 7.0) return true;
    if (blind.id === "bl_house" && handsPlayedRound === 0 && discardsUsedRound === 0) return true;
    if (blind.id === "bl_mark" && cardIsFaceFromBoss(card, pareidolia)) return true;
    if (blind.id === "bl_fish" && blind.prepped) return true;
    return false;
}

export function disableActiveBlind(blind) {
    if (!blind) return;
    blind.disabled = true;
    if (blind.id === "bl_wall") {
        blind.chips /= 2.0;
    } else if (blind.id === "bl_final_vessel") {
        blind.chips /= 3.0;
    }
}
