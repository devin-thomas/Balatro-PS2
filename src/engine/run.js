// Full Balatro Run state machine ported from sim/core/src/run.rs.

import { RngState, LuaRandom, generateRandomSeed } from "./rng.js";
import {
    cardFrontFromIndex,
    createHandsTable,
    levelUpHand,
    mostPlayedPokerHand,
    visibleHandsInPairsOrder,
    sortCards,
    makeCard,
} from "./cards.js";
import { DECK_BY_ID, CONSUMABLE_BY_ID } from "./items_data.js";
import { getStakeModifiers, RENTAL_RATE } from "./stakes.js";
import { startingParams, buildDeck } from "./decks.js";
import {
    getNewBoss,
    createActiveBlind,
    isCardDebuffedByBlind,
    stayFlippedByBlind,
    disableActiveBlind,
    getBlindChipsRequirement,
} from "./blinds.js";
import { getPokerHandInfo } from "./handeval.js";
import {
    createJokerInstance,
    findJoker,
    resolveEffectiveJoker,
    jokerSellCost,
    runSettingBlindHooks,
    runFirstHandDrawnHooks,
    runOnDiscardCardHooks,
    runPreDiscardHooks,
    runOnCardsDestroyedHooks,
    runEndOfRoundJokerHooks,
    getJokerDollarBonus,
} from "./jokers.js";
import { CHALLENGE_BY_ID, buildChallengeDeck } from "./challenges.js";
import { evaluatePlay } from "./scoring.js";
import { elementIndex, planetForHand } from "./pools.js";
import { canUseConsumable, useConsumableKey } from "./consumables.js";
import {
    addTag,
    applyTags,
    applyNewBlindChoiceTags,
    nextVoucherKey,
    nextTagKey,
    calculateRerollCost,
    generateShop,
    applyVoucherEffect,
    createJokerForRun,
    createConsumableKey,
    createConsumableInstance,
    shopItemCost,
    voucherCost,
    packCost,
    consumableSellValue,
    rerollShop,
    buyShopItem,
    redeemVoucher,
    buyPack,
    pickPackItem,
    skipPack,
    leaveShop,
    sellJoker,
    sellConsumable,
} from "./shop.js";

/** @typedef {import("./contracts.js").Suit} Suit */
/** @typedef {import("./contracts.js").Card} Card */
/** @typedef {import("./contracts.js").HandSortMode} HandSortMode */
/** @typedef {import("./contracts.js").HandType} HandType */
/** @typedef {import("./contracts.js").HandsTable} HandsTable */
/** @typedef {import("./contracts.js").EvalMods} EvalMods */
/** @typedef {import("./contracts.js").StakeModifiers} StakeModifiers */
/** @typedef {import("./contracts.js").DeckDef} DeckDef */
/** @typedef {import("./contracts.js").BlindDef} BlindDef */
/** @typedef {import("./contracts.js").ActiveBlind} ActiveBlind */
/** @typedef {import("./contracts.js").JokerInstance} JokerInstance */
/** @typedef {import("./contracts.js").ConsumableSet} ConsumableSet */
/** @typedef {import("./contracts.js").ConsumableInstance} ConsumableInstance */
/** @typedef {import("./contracts.js").TagInstance} TagInstance */
/** @typedef {import("./contracts.js").ShopState} ShopState */
/** @typedef {import("./contracts.js").ShopItemOffer} ShopItemOffer */
/** @typedef {import("./contracts.js").PackOffer} PackOffer */
/** @typedef {import("./contracts.js").PackState} PackState */
/** @typedef {import("./contracts.js").ChallengeDef} ChallengeDef */
/** @typedef {import("./contracts.js").ChallengeRulesState} ChallengeRulesState */
/** @typedef {import("./contracts.js").BlindStage} BlindStage */
/** @typedef {import("./contracts.js").RunStateName} RunStateName */
/** @typedef {import("./contracts.js").JokerEnv} JokerEnv */
/** @typedef {import("./contracts.js").JokerOutbox} JokerOutbox */
/** @typedef {import("./contracts.js").PlayResult} PlayResult */
/** @typedef {import("./contracts.js").HandPreview} HandPreview */
/** @typedef {import("./contracts.js").EvalBreakdown} EvalBreakdown */
/** @typedef {import("./contracts.js").ActionResult} ActionResult */
/** @typedef {import("./contracts.js").RunOptions} RunOptions */

const WIN_ANTE = 8;

export class BalatroRun {
    /**
     * @param {RunOptions} [opts]
     */
    constructor(opts) {
        /** @type {RunOptions} */
        const o = opts || {};
        const seed = o.seed && String(o.seed).trim() ? String(o.seed).trim().toUpperCase() : generateRandomSeed();
        const challengeDef = o.challengeId ? CHALLENGE_BY_ID[o.challengeId] || null : null;
        const deckKey = challengeDef ? "b_challenge" : o.deckKey && DECK_BY_ID[o.deckKey] ? o.deckKey : "b_red";
        const stakeLevel = challengeDef ? 1 : Math.max(1, Math.min(8, o.stakeLevel || 1));

        /** @type {string} */
        this.seed = seed;
        /** @type {RngState} */
        this.rng = new RngState(seed, o.picks || null);
        /** @type {string} */
        this.deckKey = deckKey;
        /** @type {DeckDef} */
        this.deckDef = DECK_BY_ID[deckKey];
        /** @type {number} */
        this.stakeLevel = stakeLevel;
        /** @type {StakeModifiers} */
        this.stakeMods = getStakeModifiers(stakeLevel);

        /** @type {string | null} */
        this.challengeId = challengeDef ? challengeDef.id : null;
        /** @type {ChallengeDef | null} */
        this.challengeDef = challengeDef;
        /** @type {boolean} */
        this.seeded = !!o.seeded;
        /** @type {Record<string, boolean> | null} */
        this.unlockedKeys = o.unlockedKeys || null;
        /** @type {((type: string, payload: Record<string, unknown>, run: BalatroRun) => void) | null} */
        this.onEvent = typeof o.onEvent === "function" ? o.onEvent : null;
        this.inflationCount = 0;
        this.everHadFiveOrMoreJokers = false;

        /** @type {ChallengeRulesState} */
        this.challengeRules = Object.create(null);
        /** @type {Record<string, boolean>} */
        this.bannedKeys = Object.create(null);
        /** @type {Record<string, number>} */
        const modOverrides = Object.create(null);
        if (challengeDef && challengeDef.rules) {
            const cust = challengeDef.rules.custom || [];
            for (let i = 0; i < cust.length; i++) {
                const r = cust[i];
                if (r.id === "no_reward_specific") {
                    if (!this.challengeRules.noRewardSpecific)
                        this.challengeRules.noRewardSpecific = Object.create(null);
                    if (typeof r.value === "string" && this.challengeRules.noRewardSpecific) {
                        this.challengeRules.noRewardSpecific[r.value] = true;
                    }
                } else if (r.id === "no_reward") this.challengeRules.noReward = true;
                else if (r.id === "no_extra_hand_money") this.challengeRules.noExtraHandMoney = true;
                else if (r.id === "no_interest") this.challengeRules.noInterest = true;
                else if (r.id === "chips_dollar_cap") this.challengeRules.chipsDollarCap = true;
                else if (r.id === "flipped_cards") this.challengeRules.flippedCards = Number(r.value) || 4;
                else if (r.id === "minus_hand_size_per_X_dollar")
                    this.challengeRules.minusHandSizePerXDollar = Number(r.value) || 5;
                else if (r.id === "all_eternal") this.challengeRules.allEternal = true;
                else if (r.id === "debuff_played_cards") this.challengeRules.debuffPlayedCards = true;
                else if (r.id === "set_eternal_ante") this.challengeRules.setEternalAnte = Number(r.value) || 4;
                else if (r.id === "set_joker_slots_ante") this.challengeRules.setJokerSlotsAnte = Number(r.value) || 4;
                else if (r.id === "inflation") this.challengeRules.inflation = true;
                else if (r.id === "no_shop_jokers") this.challengeRules.noShopJokers = true;
                else if (r.id === "discard_cost") this.challengeRules.discardCost = Number(r.value) || 1;
            }
            const mods = challengeDef.rules.modifiers || [];
            for (let i = 0; i < mods.length; i++) {
                modOverrides[mods[i].id] = Number(mods[i].value);
            }
        }
        if (challengeDef && challengeDef.restrictions) {
            const rs = challengeDef.restrictions;
            const lists = [rs.banned_cards || [], rs.banned_tags || [], rs.banned_other || []];
            for (let a = 0; a < lists.length; a++) {
                for (let i = 0; i < lists[a].length; i++) this.bannedKeys[lists[a][i]] = true;
            }
        }

        const params = startingParams(deckKey);
        params.discards -= this.stakeMods.discardsPenalty;
        if (modOverrides.dollars !== undefined) params.dollars = modOverrides.dollars;
        if (modOverrides.discards !== undefined) params.discards = modOverrides.discards;
        if (modOverrides.hands !== undefined) params.hands = modOverrides.hands;
        if (modOverrides.hand_size !== undefined) params.handSize = modOverrides.hand_size;
        if (modOverrides.joker_slots !== undefined) params.jokerSlots = modOverrides.joker_slots;
        if (modOverrides.consumable_slots !== undefined) params.consumableSlots = modOverrides.consumable_slots;
        if (modOverrides.reroll_cost !== undefined) params.rerollCost = modOverrides.reroll_cost;
        if (challengeDef && challengeDef.vouchers) {
            for (let i = 0; i < challengeDef.vouchers.length; i++) {
                params.vouchers.push(challengeDef.vouchers[i]);
            }
        }

        this.anteScaling = params.anteScaling;
        this.noInterest = params.noInterest || !!this.challengeRules.noInterest;
        this.moneyPerHand = params.moneyPerHand;
        this.moneyPerDiscard = params.moneyPerDiscard;
        this.startingDeckSize = 52;

        /** @type {RunStateName} */
        this.state = "BLIND_SELECT";
        /** @type {Card[]} */
        this.deck = [];
        /** @type {Card[]} */
        this.hand = [];
        /** @type {HandSortMode} */
        this.handSort = "rank";
        /** @type {Card[]} */
        this.discardPile = [];
        /** @type {Card[]} */
        this.destroyedCards = [];
        /** @type {HandsTable} */
        this.hands = createHandsTable();

        this.ante = 1;
        this.blindAnte = 1;
        this.round = 0;
        this.dollars = params.dollars;
        this.bankruptAt = 0;
        this.chips = 0;

        this.roundResetsHands = params.hands;
        this.roundResetsDiscards = params.discards;
        this.handsLeft = params.hands;
        this.discardsLeft = params.discards;
        this.unusedDiscards = 0;
        this.handSize = params.handSize;
        /** @type {number | null} */
        this.tempHandsize = null;

        this.baseRerollCost = params.rerollCost;
        this.rerollCost = params.rerollCost;
        this.rerollCostIncrease = 0;
        /** @type {number | null} */
        this.tempRerollCost = null;
        this.freeRerolls = 0;

        this.interestCap = 25;
        this.interestAmount = 1;
        this.discountPercent = 0;
        this.editionRate = 1.0;
        this.jokerRate = 20.0;
        this.tarotRate = 4.0;
        this.planetRate = 4.0;
        this.playingCardRate = 0.0;
        this.spectralRate = params.spectralRate;

        this.jokerSlots = params.jokerSlots;
        this.consumableSlots = params.consumableSlots;
        this.shopJokerMax = 2;

        this.handsPlayedRound = 0;
        this.discardsUsedRound = 0;
        this.heartsPlayedThisRound = 0;
        this.handsPlayedTotal = 0;
        this.skips = 0;

        /** @type {Record<string, number>} */
        this.bossesUsed = Object.create(null);
        /** @type {string} */
        this.bossChoice = getNewBoss(this.rng, this.bossesUsed, 1, WIN_ANTE, this.bannedKeys);
        /** @type {BlindStage} */
        this.blindOnDeck = "Small"; // Small | Big | Boss
        /** @type {ActiveBlind | null} */
        this.activeBlind = null;
        this.smallDefeated = false;
        this.bigDefeated = false;
        this.smallSkipped = false;
        this.bigSkipped = false;
        this.bossRerolled = false;
        /** @type {string | null} */
        this.forcedTag = null;
        this.lastBlindBoss = false;

        /** @type {HandType} */
        this.mostPlayedHand = "High Card";
        /** @type {HandType | null} */
        this.lastHandPlayed = null;
        /** @type {number | null} */
        this.forcedCard = null;

        /** @type {JokerInstance[]} */
        this.jokers = [];
        /** @type {ConsumableInstance[]} */
        this.consumables = [];
        /** @type {Record<string, number>} */
        this.usedKeys = Object.create(null);
        /** @type {Record<string, boolean>} */
        this.usedVouchers = Object.create(null);
        /** @type {Record<string, boolean>} */
        this.poolFlags = Object.create(null);

        /** @type {ShopState | null} */
        this.shop = null;
        /** @type {PackState | null} */
        this.pack = null;
        /** @type {string | null} */
        this.currentVoucher = null;
        this.blindTagSmall = "";
        this.blindTagBig = "";
        /** @type {TagInstance[]} */
        this.tags = [];
        /** @type {Record<number, (HandType | null)[]>} */
        this.orbitalChoices = Object.create(null);
        this.firstShopBuffoon = false;
        this.shopFree = false;
        this.shopD6ed = false;

        /** @type {string | null} */
        this.lastTarotPlanet = null;
        /** @type {Record<string, number>} */
        this.consumableUsage = Object.create(null);
        this.tarotsUsed = 0;
        this.ectoMinus = 1;
        this.probNormal = 1.0;

        this.mailCardId = 14;
        this.idolRank = 14;
        /** @type {Suit} */
        this.idolSuit = "Spades";
        /** @type {Suit | null} */
        this.ancientSuit = null;
        /** @type {Suit} */
        this.castleSuit = "Spades";

        this.sortIdCounter = 0;
        this.playingCardCounter = 0;
        this.pendingCashout = 0;
        /** @type {EvalBreakdown | null} */
        this.evalBreakdown = null;
        /** @type {PlayResult | null} */
        this.lastPlay = null;
        this.won = false;
        this.endless = false;

        // Starting vouchers
        for (let i = 0; i < params.vouchers.length; i++) {
            const vk = params.vouchers[i];
            this.usedVouchers[vk] = true;
            this.applyVoucher(vk);
        }

        // Ante 1 voucher & tags
        this.currentVoucher = nextVoucherKey(this, false);
        this.blindTagSmall = nextTagKey(this);
        this.blindTagBig = nextTagKey(this);

        // Build and shuffle deck
        /** @type {Card[]} */
        let deck;
        if (this.challengeDef) {
            let sid = 0;
            deck = buildChallengeDeck(this.challengeDef, () => ++sid);
        } else {
            deck = buildDeck(params, this.rng);
        }
        this.sortIdCounter = deck.length;
        this.playingCardCounter = deck.length;
        this.startingDeckSize = deck.length;
        this.rng.pseudoshuffle(deck, "shuffle");
        this.deck = deck;

        // Challenge starting Jokers & Consumables
        if (this.challengeDef) {
            const cJokers = this.challengeDef.jokers || [];
            for (let i = 0; i < cJokers.length; i++) {
                const sj = cJokers[i];
                const sortId = this.nextSortId();
                this.addUsed(sj.id);
                const inst = createJokerInstance(sj.id, sortId, {
                    edition: sj.edition || null,
                    eternal: !!sj.eternal || !!this.challengeRules.allEternal,
                    pinned: !!sj.pinned,
                });
                inst.pinned = !!sj.pinned;
                this.addJoker(inst);
            }
            const cCons = this.challengeDef.consumeables || [];
            for (let i = 0; i < cCons.length; i++) {
                this.addConsumable(cCons[i].id);
            }
        }

        // Roll initial joker targets (Checkered suit conversion is handled in buildDeck)
        this.resetIdolCard();
        this.resetMailRank();
        this.ancientSuit = null;
        this.resetAncientCard();
        this.resetCastleCard();

        for (let i = 0; i < params.consumables.length; i++) {
            this.addConsumable(params.consumables[i]);
        }

        this.enterBlindSelect();
    }

    /**
     * @returns {number}
     */
    nextSortId() {
        this.sortIdCounter += 1;
        return this.sortIdCounter;
    }

    /**
     * @param {string} key
     * @returns {void}
     */
    addUsed(key) {
        this.usedKeys[key] = (this.usedKeys[key] || 0) + 1;
    }

    /**
     * @param {string} key
     * @returns {void}
     */
    removeUsed(key) {
        if (!this.usedKeys[key]) return;
        this.usedKeys[key] -= 1;
        if (this.usedKeys[key] <= 0) delete this.usedKeys[key];
    }

    /**
     * @returns {boolean}
     */
    showmanOwned() {
        return findJoker(this.jokers, "j_ring_master");
    }

    /**
     * @returns {boolean}
     */
    astronomerOwned() {
        return findJoker(this.jokers, "j_astronomer");
    }

    /**
     * @returns {EvalMods}
     */
    liveEvalMods() {
        return {
            fourFingers: findJoker(this.jokers, "j_four_fingers"),
            shortcut: findJoker(this.jokers, "j_shortcut"),
            smeared: findJoker(this.jokers, "j_smeared"),
        };
    }

    /**
     * @param {string} type
     * @param {Record<string, unknown>} [payload]
     * @returns {void}
     */
    emitEvent(type, payload) {
        if (this.onEvent) this.onEvent(type, payload || {}, this);
    }

    /**
     * @returns {number}
     */
    effectiveHandSize() {
        let sz = this.handSize;
        if (this.challengeRules && this.challengeRules.minusHandSizePerXDollar) {
            sz -= Math.floor(Math.max(0, this.dollars) / this.challengeRules.minusHandSizePerXDollar);
        }
        return Math.max(1, sz);
    }

    /**
     * @param {number} cost
     * @returns {boolean}
     */
    affordable(cost) {
        return cost <= 0 || cost <= this.dollars - this.bankruptAt;
    }

    /**
     * @param {BlindDef} proto
     * @returns {number}
     */
    blindReward(proto) {
        if (this.challengeRules && this.challengeRules.noReward) return 0;
        if (this.challengeRules && this.challengeRules.noRewardSpecific) {
            const stage = proto.id === "bl_small" ? "Small" : proto.id === "bl_big" ? "Big" : "Boss";
            if (this.challengeRules.noRewardSpecific[stage]) return 0;
        }
        if (proto.id === "bl_small" && this.stakeMods.noSmallBlindReward) return 0;
        return proto.dollars;
    }

    /**
     * @param {BlindDef} proto
     * @param {number} ante
     * @returns {number}
     */
    blindRequirement(proto, ante) {
        return getBlindChipsRequirement(proto, ante, this.stakeMods.scaling, this.anteScaling);
    }

    /**
     * @param {HandType} ht
     * @param {number} amount
     * @returns {void}
     */
    levelUpHand(ht, amount) {
        levelUpHand(this.hands, ht, amount);
    }

    /**
     * @returns {void}
     */
    enterBlindSelect() {
        this.state = "BLIND_SELECT";
        this.rollOrbitalChoices();
        applyTags(this, "Immediate");
        applyNewBlindChoiceTags(this);
    }

    /**
     * @returns {void}
     */
    rollOrbitalChoices() {
        if (!this.orbitalChoices[this.ante]) this.orbitalChoices[this.ante] = [null, null, null];
        const entry = this.orbitalChoices[this.ante];
        const pool = visibleHandsInPairsOrder(this.hands);
        /** @type {readonly ("small" | "big" | "boss")[]} */
        const blindNames = ["small", "big", "boss"];
        for (let slot = 0; slot < 3; slot++) {
            if (entry[slot]) continue;
            const drawn = pool[elementIndex(this.rng, "orbital", pool.length)];
            entry[slot] = this.rng.picks
                ? this.rng.picks.decide({ kind: "orbital", ante: this.ante, blind: blindNames[slot] }, drawn, pool)
                : drawn;
        }
    }

    /**
     * @param {BlindStage} stage
     * @returns {HandType | null}
     */
    orbitalChoice(stage) {
        const slot = stage === "Small" ? 0 : stage === "Big" ? 1 : 2;
        return this.orbitalChoices[this.ante] ? this.orbitalChoices[this.ante][slot] : null;
    }

    /**
     * @param {JokerInstance} j
     * @returns {void}
     */
    addJoker(j) {
        if (j.edition === "negative") this.jokerSlots += 1;
        this.jokerPassivesOn(j);
        if (j.pinned) {
            let pIdx = 0;
            while (pIdx < this.jokers.length && this.jokers[pIdx].pinned) pIdx++;
            this.jokers.splice(pIdx, 0, j);
        } else {
            this.jokers.push(j);
        }
        if (this.jokers.length > 4) this.everHadFiveOrMoreJokers = true;
    }

    /**
     * @param {JokerInstance} copy
     * @returns {void}
     */
    addCopiedJoker(copy) {
        this.addJoker(copy);
        if (copy.perishTally === 0) this.jokerPassivesOff(copy);
    }

    /**
     * @param {number} idx
     * @returns {void}
     */
    removeJokerAt(idx) {
        const j = this.jokers.splice(idx, 1)[0];
        if (!j) return;
        if (j.edition === "negative") this.jokerSlots -= 1;
        if (!j.debuffed) this.jokerPassivesOff(j);
        this.removeUsed(j.id);
    }

    /**
     * @param {string} key
     * @returns {ConsumableInstance}
     */
    addConsumable(key) {
        const c = createConsumableInstance(this, key);
        this.consumables.push(c);
        return c;
    }

    /**
     * @param {JokerInstance} j
     * @returns {void}
     */
    jokerPassivesOn(j) {
        if (j.id === "j_juggler") this.handSize += 1;
        else if (j.id === "j_drunkard") {
            this.roundResetsDiscards += 1;
            this.discardsLeft += 1;
        } else if (j.id === "j_merry_andy") {
            this.handSize -= 1;
            this.roundResetsDiscards += 3;
            this.discardsLeft += 3;
        } else if (j.id === "j_credit_card") this.bankruptAt -= 20;
        else if (j.id === "j_chicot") {
            if (this.activeBlind && this.activeBlind.proto.isBoss && !this.activeBlind.disabled) {
                this.disableBoss();
            }
        } else if (j.id === "j_chaos") {
            this.freeRerolls += 1;
            calculateRerollCost(this, true);
        } else if (j.id === "j_turtle_bean") {
            this.handSize += Math.floor(j.state.extra);
        } else if (j.id === "j_oops") {
            this.probNormal *= 2.0;
        } else if (j.id === "j_to_the_moon") {
            this.interestAmount += 1;
        } else if (j.id === "j_troubadour") {
            this.handSize += 2;
            this.roundResetsHands -= 1;
        } else if (j.id === "j_stuntman") {
            this.handSize -= 2;
        }
    }

    /**
     * @param {JokerInstance} j
     * @returns {void}
     */
    jokerPassivesOff(j) {
        if (j.id === "j_juggler") this.handSize -= 1;
        else if (j.id === "j_drunkard") {
            this.roundResetsDiscards -= 1;
            this.discardsLeft -= 1;
        } else if (j.id === "j_merry_andy") {
            this.handSize += 1;
            this.roundResetsDiscards -= 3;
            this.discardsLeft -= 3;
        } else if (j.id === "j_credit_card") this.bankruptAt += 20;
        else if (j.id === "j_chaos") {
            this.freeRerolls -= 1;
            calculateRerollCost(this, true);
        } else if (j.id === "j_turtle_bean") {
            this.handSize -= Math.floor(j.state.extra);
        } else if (j.id === "j_oops") {
            this.probNormal /= 2.0;
        } else if (j.id === "j_to_the_moon") {
            this.interestAmount -= 1;
        } else if (j.id === "j_troubadour") {
            this.handSize -= 2;
            this.roundResetsHands += 1;
        } else if (j.id === "j_stuntman") {
            this.handSize += 2;
        }
    }

    /**
     * @param {number} idx
     * @param {boolean} debuff
     * @returns {void}
     */
    setJokerDebuffed(idx, debuff) {
        const j = this.jokers[idx];
        if (!j) return;
        if (j.perishTally === 0 && !debuff) return;
        if (j.debuffed === debuff) return;
        j.debuffed = debuff;
        if (debuff) this.jokerPassivesOff(j);
        else this.jokerPassivesOn(j);
    }

    /**
     * @returns {void}
     */
    jokerSellingCardPass() {
        for (let i = 0; i < this.jokers.length; i++) {
            const res = resolveEffectiveJoker(this.jokers, i);
            if (!res || res.blueprint) continue;
            if (this.jokers[res.idx].id === "j_campfire") this.jokers[res.idx].state.xMult += 0.25;
        }
    }

    /**
     * @param {string} key
     * @returns {void}
     */
    applyVoucher(key) {
        applyVoucherEffect(this, key);
    }

    /**
     * @returns {{ sortId: number, rank: number, suit: Suit }[]}
     */
    validResetCards() {
        /** @type {{ sortId: number, rank: number, suit: Suit }[]} */
        const all = [];
        const lists = [this.deck, this.hand, this.discardPile];
        for (let a = 0; a < lists.length; a++) {
            for (let i = 0; i < lists[a].length; i++) {
                const c = lists[a][i];
                if (c.enhancement !== "m_stone") all.push({ sortId: c.sortId, rank: c.rank, suit: c.suit });
            }
        }
        all.sort((a, b) => a.sortId - b.sortId);
        return all;
    }

    /**
     * @returns {void}
     */
    resetIdolCard() {
        this.idolRank = 14;
        this.idolSuit = "Spades";
        const cards = this.validResetCards();
        if (cards.length > 0) {
            const pick = cards[elementIndex(this.rng, "idol" + this.ante, cards.length)];
            this.idolRank = pick.rank;
            this.idolSuit = pick.suit;
        }
    }

    /**
     * @returns {void}
     */
    resetMailRank() {
        this.mailCardId = 14;
        const cards = this.validResetCards();
        if (cards.length > 0) {
            const pick = cards[elementIndex(this.rng, "mail" + this.ante, cards.length)];
            this.mailCardId = pick.rank;
        }
    }

    /**
     * @returns {void}
     */
    resetAncientCard() {
        /** @type {readonly Suit[]} */
        const order = ["Spades", "Hearts", "Clubs", "Diamonds"];
        const pool = order.filter((s) => s !== this.ancientSuit);
        this.ancientSuit = pool[elementIndex(this.rng, "anc" + this.ante, pool.length)];
    }

    /**
     * @returns {void}
     */
    resetCastleCard() {
        this.castleSuit = "Spades";
        const cards = this.validResetCards();
        if (cards.length > 0) {
            const pick = cards[elementIndex(this.rng, "cas" + this.ante, cards.length)];
            this.castleSuit = pick.suit;
        }
    }

    /**
     * @param {readonly Card[]} [inPlay]
     * @returns {JokerEnv}
     */
    jokerEnv(inPlay) {
        const extraPlay = inPlay || [];
        let steel = 0,
            stone = 0,
            driver = 0,
            nine = 0,
            len = 0;
        const lists = [this.deck, this.hand, this.discardPile, extraPlay];
        for (let a = 0; a < lists.length; a++) {
            for (let i = 0; i < lists[a].length; i++) {
                const c = lists[a][i];
                len++;
                if (c.enhancement === "m_steel") steel++;
                else if (c.enhancement === "m_stone") stone++;
                if (c.enhancement) driver++;
                if (c.enhancement !== "m_stone" && c.rank === 9) nine++;
            }
        }
        let planetsUsed = 0;
        const uKeys = Object.keys(this.consumableUsage);
        for (let i = 0; i < uKeys.length; i++) {
            const m = CONSUMABLE_BY_ID[uKeys[i]];
            if (m && m.set === "Planet") planetsUsed++;
        }
        return {
            ante: this.ante,
            probNormal: this.probNormal,
            deckLen: this.deck.length,
            discardsLeft: this.discardsLeft,
            discardsUsedRound: this.discardsUsedRound,
            handsLeft: this.handsLeft,
            handsPlayedRound: this.handsPlayedRound,
            handsPlayedTotal: this.handsPlayedTotal,
            dollars: this.dollars,
            skips: this.skips,
            consumablesLen: this.consumables.length,
            consumableSlots: this.consumableSlots,
            jokerSlots: this.jokerSlots,
            tarotsUsed: this.tarotsUsed,
            planetsUsed: planetsUsed,
            mailCardId: this.mailCardId,
            idolRank: this.idolRank,
            idolSuit: this.idolSuit,
            ancientSuit: this.ancientSuit,
            castleSuit: this.castleSuit,
            discountPercent: this.discountPercent,
            observatory: !!this.usedVouchers["v_observatory"],
            consumableKeys: this.consumables.map((c) => c.id),
            playingCardsLen: len,
            startingDeckSize: this.startingDeckSize,
            steelTally: steel,
            stoneTally: stone,
            driverTally: driver,
            nineTally: nine,
            blindIsBoss: !!(this.activeBlind && this.activeBlind.proto.isBoss),
            blindChips: this.activeBlind ? this.activeBlind.chips : 0,
            gameChips: this.chips,
            sortIdBase: this.sortIdCounter,
        };
    }

    /**
     * @param {JokerOutbox} out
     * @returns {void}
     */
    applyJokerOutbox(out) {
        this.sortIdCounter += out.sortIdsUsed || 0;
        this.playingCardCounter += out.playingCardsDelta || 0;
        for (let i = 0; i < out.events.length; i++) {
            const ev = out.events[i];
            if (ev.type === "create_consumable") {
                const k = createConsumableKey(this, ev.set, ev.append, false);
                this.addConsumable(k);
            } else if (ev.type === "destroy_joker") {
                const pos = this.jokers.findIndex((j) => j.sortId === ev.sortId);
                if (pos !== -1) this.removeJokerAt(pos);
            } else if (ev.type === "set_gros_michel_extinct") {
                this.poolFlags["gros_michel_extinct"] = true;
            } else if (ev.type === "create_jokers") {
                for (let k = 0; k < ev.count; k++) {
                    const j = createJokerForRun(this, 0.0, false, "rif", "Direct");
                    this.addJoker(j);
                }
            } else if (ev.type === "disable_boss") {
                this.disableBoss();
            } else if (ev.type === "burglar") {
                this.handsLeft += 3;
                this.discardsLeft = 0;
            } else if (ev.type === "create_marble_stone") {
                const fIdx = elementIndex(this.rng, "marb_fr" + this.ante, 52);
                const front = cardFrontFromIndex(fIdx);
                this.playingCardCounter += 1;
                const card = makeCard(front.rank, front.suit, this.nextSortId(), { enhancement: "m_stone" });
                this.deck.unshift(card);
            } else if (ev.type === "create_certificate") {
                const fIdx = elementIndex(this.rng, "cert_fr" + this.ante, 52);
                const front = cardFrontFromIndex(fIdx);
                const sPoll = this.rng.random("certsl" + this.ante);
                /** @type {import("./contracts.js").Seal} */
                let seal = "Purple";
                if (sPoll > 0.75) seal = "Red";
                else if (sPoll > 0.5) seal = "Blue";
                else if (sPoll > 0.25) seal = "Gold";
                this.playingCardCounter += 1;
                const card = makeCard(front.rank, front.suit, this.nextSortId(), { seal });
                this.hand.push(card);
                sortCards(this.hand, this.handSort);
            } else if (ev.type === "gift_card") {
                for (let k = 0; k < this.jokers.length; k++) this.jokers[k].extraValue += 1;
                for (let k = 0; k < this.consumables.length; k++) this.consumables[k].extraValue += 1;
            } else if (ev.type === "turtle_bean_shrink") {
                this.handSize -= 1;
            }
        }
    }

    /**
     * @returns {ActionResult}
     */
    selectBlind() {
        if (this.state !== "BLIND_SELECT") return { ok: false, error: "Wrong state" };
        this.round += 1;
        const blindId =
            this.blindOnDeck === "Small" ? "bl_small" : this.blindOnDeck === "Big" ? "bl_big" : this.bossChoice;
        this.handsLeft = Math.max(1, this.roundResetsHands);
        this.discardsLeft = Math.max(0, this.roundResetsDiscards);
        this.handsPlayedRound = 0;
        this.discardsUsedRound = 0;
        this.heartsPlayedThisRound = 0;

        this.rerollCostIncrease = 0;
        this.freeRerolls = this.jokers.filter((j) => j.id === "j_chaos" && !j.debuffed).length;
        calculateRerollCost(this, true);

        const hKeys = Object.keys(this.hands);
        for (let i = 0; i < hKeys.length; i++) this.hands[hKeys[i]].playedThisRound = 0;

        const blind = createActiveBlind(blindId, this.ante, this.stakeMods.scaling, this.anteScaling);
        this.lastBlindBoss = blind.proto.isBoss;

        [this.deck, this.hand, this.discardPile].forEach((arr) => {
            for (let i = 0; i < arr.length; i++) arr[i].faceDown = false;
        });

        if (!blind.disabled) {
            if (blind.id === "bl_water") {
                blind.discardsSub = this.discardsLeft;
                this.discardsLeft -= blind.discardsSub;
            } else if (blind.id === "bl_needle") {
                blind.handsSub = this.roundResetsHands - 1;
                this.handsLeft -= blind.handsSub;
            } else if (blind.id === "bl_manacle") {
                this.handSize -= 1;
            } else if (blind.id === "bl_final_acorn") {
                for (let i = 0; i < this.jokers.length; i++) this.jokers[i].flipped = true;
                if (this.jokers.length > 1) {
                    let seedVal = 0;
                    for (let k = 0; k < 3; k++) seedVal = this.rng.pseudoseed("aajk");
                    this.jokers.sort((a, b) => a.sortId - b.sortId);
                    const lr = LuaRandom.seeded(seedVal);
                    for (let i = this.jokers.length - 1; i >= 1; i--) {
                        const j = lr.randomRange(1, i + 1) - 1;
                        const tmp = this.jokers[i];
                        this.jokers[i] = this.jokers[j];
                        this.jokers[j] = tmp;
                    }
                }
            }
        }

        const pareidolia = findJoker(this.jokers, "j_pareidolia");
        const smeared = findJoker(this.jokers, "j_smeared");
        [this.deck, this.hand, this.discardPile].forEach((arr) => {
            for (let i = 0; i < arr.length; i++) {
                arr[i].debuff = !!arr[i].permaDebuff || isCardDebuffedByBlind(blind, arr[i], pareidolia, smeared);
            }
        });
        this.activeBlind = blind;

        const env = this.jokerEnv();
        /** @type {JokerOutbox} */
        const out = {
            events: [],
            dollarBuffer: 0,
            jokerBuffer: 0,
            consumableBuffer: 0,
            sortIdsUsed: 0,
            playingCardsDelta: 0,
        };
        runSettingBlindHooks(this.jokers, env, out, this.rng);
        this.applyJokerOutbox(out);

        this.rng.pseudoshuffle(this.deck, "nr" + this.ante);
        applyTags(this, "RoundStartBonus");
        this.drawToHand();
        this.state = "PLAYING";
        this.emitEvent("discover", { key: blind.id, kind: "Blind" });
        return { ok: true };
    }

    /**
     * @returns {void}
     */
    drawToHand() {
        const blind = this.activeBlind;
        const serpent =
            blind &&
            !blind.disabled &&
            blind.id === "bl_serpent" &&
            (this.handsPlayedRound > 0 || this.discardsUsedRound > 0);
        const effHandSize = this.effectiveHandSize();
        const space = serpent
            ? Math.min(this.deck.length, 3)
            : Math.min(this.deck.length, Math.max(0, effHandSize - this.hand.length));
        const pareidolia = findJoker(this.jokers, "j_pareidolia");

        for (let i = 0; i < space; i++) {
            const card = this.deck.pop();
            if (!card) break;
            card.selected = false;
            card.faceDown = stayFlippedByBlind(
                blind,
                this.rng,
                card,
                this.handsPlayedRound,
                this.discardsUsedRound,
                this.probNormal,
                pareidolia
            );
            if (this.challengeRules && this.challengeRules.flippedCards && !card.faceDown) {
                if (this.rng.random("flipped_cards" + this.ante) < 1.0 / this.challengeRules.flippedCards) {
                    card.faceDown = true;
                }
            }
            this.hand.push(card);
        }
        sortCards(this.hand, this.handSort);

        if (this.handsPlayedRound === 0 && this.discardsUsedRound === 0) {
            /** @type {JokerOutbox} */
            const out = {
                events: [],
                dollarBuffer: 0,
                jokerBuffer: 0,
                consumableBuffer: 0,
                sortIdsUsed: 0,
                playingCardsDelta: 0,
            };
            runFirstHandDrawnHooks(this.jokers, out);
            this.applyJokerOutbox(out);
        }

        let crimson = false;
        if (blind && !blind.disabled) {
            if (blind.id === "bl_final_bell") {
                const hasForced = this.forcedCard && this.hand.some((c) => c.sortId === this.forcedCard);
                if (!hasForced && this.hand.length > 0) {
                    const ids = this.hand.map((c) => c.sortId).sort((a, b) => a - b);
                    this.forcedCard = ids[elementIndex(this.rng, "cerulean_bell", ids.length)];
                    for (let i = 0; i < this.hand.length; i++) {
                        this.hand[i].forcedSelection = this.hand[i].sortId === this.forcedCard;
                        if (this.hand[i].forcedSelection) this.hand[i].selected = true;
                    }
                }
            }
            crimson = blind.id === "bl_final_heart" && blind.prepped;
            blind.prepped = false;
        }

        if (crimson) {
            const cand = this.jokers
                .filter((j) => !j.debuffed || this.jokers.length < 2)
                .map((j) => j.sortId)
                .sort((a, b) => a - b);
            for (let i = 0; i < this.jokers.length; i++) this.setJokerDebuffed(i, false);
            if (cand.length > 0) {
                const sid = cand[elementIndex(this.rng, "crimson_heart", cand.length)];
                const idx = this.jokers.findIndex((j) => j.sortId === sid);
                if (idx !== -1) this.setJokerDebuffed(idx, true);
            }
        }
    }

    /**
     * @returns {void}
     */
    disableBoss() {
        const blind = this.activeBlind;
        if (!blind || blind.disabled) return;
        disableActiveBlind(blind);
        if (blind.id === "bl_water") this.discardsLeft += blind.discardsSub;
        for (let i = 0; i < this.hand.length; i++) this.hand[i].faceDown = false;
        if (blind.id === "bl_needle") this.handsLeft += blind.handsSub;
        if (blind.id === "bl_final_bell") {
            this.forcedCard = null;
            for (let i = 0; i < this.hand.length; i++) this.hand[i].forcedSelection = false;
        }
        if (blind.id === "bl_manacle") {
            this.handSize += 1;
            if (this.deck.length > 0) {
                const card = this.deck.pop();
                if (card) {
                    card.selected = false;
                    this.hand.push(card);
                    sortCards(this.hand, this.handSort);
                }
            }
        }
        [this.deck, this.hand, this.discardPile].forEach((arr) => {
            for (let i = 0; i < arr.length; i++) arr[i].debuff = !!arr[i].permaDebuff;
        });
        if (blind.proto.isBoss && this.chips >= blind.chips && this.state === "PLAYING") {
            this.endRound();
        }
    }

    /**
     * @returns {ActionResult}
     */
    skipBlind() {
        if (this.state !== "BLIND_SELECT") return { ok: false, error: "Wrong state" };
        if (this.blindOnDeck === "Boss") return { ok: false, error: "Cannot skip Boss" };
        this.skips += 1;
        const stage = this.blindOnDeck;
        const key = stage === "Small" ? this.blindTagSmall : this.blindTagBig;
        const orbital = key === "tag_orbital" ? this.orbitalChoice(stage) : null;
        addTag(this, key, orbital);
        if (stage === "Small") {
            this.smallSkipped = true;
            this.blindOnDeck = "Big";
        } else {
            this.bigSkipped = true;
            this.blindOnDeck = "Boss";
        }
        applyTags(this, "Immediate");
        applyNewBlindChoiceTags(this);
        return { ok: true };
    }

    /**
     * @returns {boolean}
     */
    canRerollBoss() {
        return (
            this.state === "BLIND_SELECT" &&
            this.dollars - this.bankruptAt - 10 >= 0 &&
            (!!this.usedVouchers["v_retcon"] || (!!this.usedVouchers["v_directors_cut"] && !this.bossRerolled))
        );
    }

    /**
     * @returns {ActionResult}
     */
    rerollBoss() {
        if (!this.canRerollBoss()) return { ok: false, error: "Cannot reroll boss" };
        this.bossRerolled = true;
        this.dollars -= 10;
        this.bossChoice = getNewBoss(this.rng, this.bossesUsed, this.ante, WIN_ANTE, this.bannedKeys);
        applyNewBlindChoiceTags(this);
        return { ok: true };
    }

    /**
     * @param {HandSortMode} mode
     * @returns {void}
     */
    sortHand(mode) {
        this.handSort = mode;
        sortCards(this.hand, this.handSort);
    }

    /**
     * @param {number} from
     * @param {number} to
     * @returns {boolean}
     */
    moveHandCard(from, to) {
        if (from < 0 || from >= this.hand.length || to < 0 || to >= this.hand.length || from === to) return false;
        const c = this.hand.splice(from, 1)[0];
        this.hand.splice(to, 0, c);
        return true;
    }

    /**
     * @param {number} from
     * @param {number} to
     * @returns {boolean}
     */
    moveJoker(from, to) {
        if (from < 0 || from >= this.jokers.length || to < 0 || to >= this.jokers.length || from === to) return false;
        if (this.jokers[from].pinned || this.jokers[to].pinned) return false;
        const j = this.jokers.splice(from, 1)[0];
        this.jokers.splice(to, 0, j);
        return true;
    }

    /**
     * @returns {HandPreview | null}
     */
    previewSelectedHand() {
        const sel = this.hand.filter((c) => c.selected);
        if (sel.length === 0) return null;
        const info = getPokerHandInfo(sel, this.liveEvalMods());
        const row = this.hands[info.handType];
        return {
            handType: info.handType,
            level: row.level,
            chips: row.chips,
            mult: row.mult,
            scoring: info.scoring,
        };
    }

    /**
     * @returns {ActionResult}
     */
    playSelectedHand() {
        if (this.state !== "PLAYING") return { ok: false, error: "Wrong state" };
        /** @type {number[]} */
        const indices = [];
        for (let i = 0; i < this.hand.length; i++) {
            if (this.hand[i].selected) indices.push(i);
        }
        if (indices.length === 0 || indices.length > 5) return { ok: false, error: "Select 1-5 cards" };
        if (this.forcedCard) {
            const fi = this.hand.findIndex((c) => c.sortId === this.forcedCard);
            if (fi !== -1 && indices.indexOf(fi) === -1) return { ok: false, error: "Forced card must be played" };
        }

        /** @type {Card[]} */
        const play = [];
        for (let i = indices.length - 1; i >= 0; i--) {
            const c = this.hand.splice(indices[i], 1)[0];
            c.faceDown = false;
            c.selected = false;
            c.forcedSelection = false;
            play.unshift(c);
        }

        // Blind:press_play
        const blind = this.activeBlind;
        if (blind && !blind.disabled) {
            if (blind.id === "bl_hook") {
                blind.triggered = true;
                let candidates = this.hand.map((c) => c.sortId);
                /** @type {number[]} */
                const picked = [];
                for (let k = 0; k < 2; k++) {
                    if (this.hand.length > k && candidates.length > 0) {
                        const sorted = candidates.slice().sort((a, b) => a - b);
                        const sid = sorted[elementIndex(this.rng, "hook", sorted.length)];
                        candidates = candidates.filter((s) => s !== sid);
                        picked.push(sid);
                    }
                }
                if (picked.length > 0) {
                    /** @type {Card[]} */
                    const hooked = [];
                    for (let i = this.hand.length - 1; i >= 0; i--) {
                        if (picked.indexOf(this.hand[i].sortId) !== -1) {
                            hooked.unshift(this.hand.splice(i, 1)[0]);
                        }
                    }
                    this.discardCardsInternal(hooked, true);
                }
            } else if (blind.id === "bl_tooth") {
                blind.triggered = true;
                this.dollars -= play.length;
            } else if (blind.id === "bl_fish") {
                blind.prepped = true;
            } else if (blind.id === "bl_final_heart" && this.jokers.length > 0) {
                blind.prepped = true;
            }
        }

        this.handsLeft -= 1;
        const env = this.jokerEnv(play);
        /** @type {JokerOutbox} */
        const out = {
            events: [],
            dollarBuffer: 0,
            jokerBuffer: 0,
            consumableBuffer: 0,
            sortIdsUsed: 0,
            playingCardsDelta: 0,
        };
        const dollarsRef = { value: this.dollars };

        const result = evaluatePlay({
            play,
            held: this.hand,
            jokers: this.jokers,
            handsTable: this.hands,
            rng: this.rng,
            blind: this.activeBlind,
            mostPlayed: this.mostPlayedHand,
            dollarsRef,
            mods: this.liveEvalMods(),
            probNormal: this.probNormal,
            balance: !!this.deckDef.config.plasma,
            chipsDollarCap: !!(this.challengeRules && this.challengeRules.chipsDollarCap),
            env,
            out,
        });

        this.dollars = dollarsRef.value;
        this.applyJokerOutbox(out);
        this.chips += result.score;
        this.lastHandPlayed = result.handType;
        this.handsPlayedRound += 1;
        this.handsPlayedTotal += 1;

        for (let i = 0; i < play.length; i++) {
            if (play[i].suit === "Hearts" && play[i].enhancement !== "m_stone") {
                this.heartsPlayedThisRound += 1;
            }
            if (this.challengeRules && this.challengeRules.debuffPlayedCards) {
                play[i].permaDebuff = true;
                play[i].debuff = true;
            }
        }

        for (let i = play.length - 1; i >= 0; i--) {
            if (result.destroyed.indexOf(i) !== -1) {
                this.destroyedCards.push(play[i]);
            } else {
                play[i].playedThisAnte = true;
                this.discardPile.push(play[i]);
            }
        }

        this.lastPlay = Object.assign({}, result, { playedCards: play });
        this.emitEvent("play_hand", {
            result: this.lastPlay,
            playedCards: play,
            handsLeft: this.handsLeft,
            discardsUsed: this.discardsUsedRound,
        });
        const wonBlind = this.activeBlind && this.chips >= this.activeBlind.chips;
        if (wonBlind || this.handsLeft <= 0) {
            this.endRound();
        } else {
            this.drawToHand();
        }
        return { ok: true, result: this.lastPlay };
    }

    /**
     * @returns {ActionResult}
     */
    discardSelectedCards() {
        if (this.state !== "PLAYING") return { ok: false, error: "Wrong state" };
        if (this.discardsLeft <= 0) return { ok: false, error: "No discards left" };
        /** @type {number[]} */
        const indices = [];
        for (let i = 0; i < this.hand.length; i++) {
            if (this.hand[i].selected) indices.push(i);
        }
        if (indices.length === 0 || indices.length > 5) return { ok: false, error: "Select 1-5 cards" };
        if (this.forcedCard) {
            const fi = this.hand.findIndex((c) => c.sortId === this.forcedCard);
            if (fi !== -1 && indices.indexOf(fi) === -1) return { ok: false, error: "Forced card must be included" };
        }
        const dCost = (this.challengeRules && this.challengeRules.discardCost) || 0;
        if (dCost > 0 && !this.affordable(dCost)) {
            return { ok: false, error: "Not enough money" };
        }
        if (dCost > 0) {
            this.dollars -= dCost;
        }

        /** @type {Card[]} */
        const cards = [];
        for (let i = indices.length - 1; i >= 0; i--) {
            const c = this.hand.splice(indices[i], 1)[0];
            c.selected = false;
            c.forcedSelection = false;
            cards.unshift(c);
        }
        this.discardsLeft -= 1;
        const prevDollars = this.dollars;
        this.discardCardsInternal(cards, false);
        const earnedDollars = this.dollars - prevDollars;
        this.discardsUsedRound += 1;
        this.emitEvent("discard", { discardedCards: cards, earnedDollars });
        this.drawToHand();
        return { ok: true, discardedCards: cards, earnedDollars };
    }

    /**
     * @param {readonly Card[]} cards
     * @param {boolean} hook
     * @returns {void}
     */
    discardCardsInternal(cards, hook) {
        const env = this.jokerEnv();
        const mods = this.liveEvalMods();
        /** @type {JokerOutbox} */
        const out = {
            events: [],
            dollarBuffer: 0,
            jokerBuffer: 0,
            consumableBuffer: 0,
            sortIdsUsed: 0,
            playingCardsDelta: 0,
        };
        const dollarsRef = { value: this.dollars };

        runPreDiscardHooks(this.jokers, cards, hook, this.hands, mods, env, (sel, m) => {
            const info = getPokerHandInfo(sel, m);
            levelUpHand(this.hands, info.handType, 1);
        });

        let purpleTriggers = 0;
        /** @type {Card[]} */
        const destroyedNow = [];
        for (let i = 0; i < cards.length; i++) {
            const card = cards[i];
            if (
                card.seal === "Purple" &&
                !card.debuff &&
                this.consumables.length + purpleTriggers < this.consumableSlots
            ) {
                purpleTriggers++;
            }
            const removed = runOnDiscardCardHooks(this.jokers, card, cards, env, out, dollarsRef);
            if (removed) {
                destroyedNow.push(card);
                this.destroyedCards.push(card);
            } else {
                card.faceDown = false;
                this.discardPile.push(card);
            }
        }
        if (destroyedNow.length > 0) runOnCardsDestroyedHooks(this.jokers, destroyedNow);
        this.dollars = dollarsRef.value;
        this.applyJokerOutbox(out);

        for (let i = 0; i < purpleTriggers; i++) {
            const key = createConsumableKey(this, "Tarot", "8ba", false);
            this.addConsumable(key);
        }
    }

    /**
     * @returns {void}
     */
    endRound() {
        let gameOver = !!(this.activeBlind && this.chips - this.activeBlind.chips < 0);
        const env = this.jokerEnv();
        /** @type {JokerOutbox} */
        const out = {
            events: [],
            dollarBuffer: 0,
            jokerBuffer: 0,
            consumableBuffer: 0,
            sortIdsUsed: 0,
            playingCardsDelta: 0,
        };
        const saved = runEndOfRoundJokerHooks(this.jokers, this.hands, gameOver, env, out, this.rng);

        // Rental & Perishable countdown in the same end_of_round loop before outbox destructions
        for (let i = 0; i < this.jokers.length; i++) {
            if (this.jokers[i].rental) this.dollars -= RENTAL_RATE;
            const pt = this.jokers[i].perishTally;
            if (pt === 1) {
                this.jokers[i].perishTally = 0;
                this.setJokerDebuffed(i, true);
            } else if (pt !== null && pt > 1) {
                this.jokers[i].perishTally = pt - 1;
            }
        }
        this.applyJokerOutbox(out);

        if (saved) gameOver = false;
        if (gameOver) {
            this.state = "GAME_OVER";
            this.emitEvent("game_over", {});
            return;
        }

        this.unusedDiscards += this.discardsLeft;
        const blind = this.activeBlind;
        if (!blind) return;
        const blindProto = blind.proto;
        const blindDisabled = blind.disabled;
        const defeatedAnte = this.ante;

        if (this.ante === WIN_ANTE && blindProto.isBoss && !this.endless) {
            this.won = true;
        }
        if (blindProto.isBoss) {
            const drawnMost = mostPlayedPokerHand(this.hands);
            this.mostPlayedHand = this.rng.picks
                ? this.rng.picks.decide({ kind: "ox_most_played", ante: this.ante }, drawnMost, null)
                : drawnMost;
        }

        if (blindProto.isBoss && this.challengeRules) {
            if (this.challengeRules.setEternalAnte === defeatedAnte) {
                for (let i = 0; i < this.jokers.length; i++) {
                    this.jokers[i].eternal = true;
                    this.jokers[i].perishTally = null;
                }
            }
            if (this.challengeRules.setJokerSlotsAnte === defeatedAnte) {
                let negCount = 0;
                for (let i = 0; i < this.jokers.length; i++) {
                    if (this.jokers[i].edition === "negative") negCount++;
                }
                this.jokerSlots = negCount;
            }
        }

        // Held-in-hand end-of-round (Gold cards, Blue seals, Red seals, Mime)
        let planetTriggers = 0;
        for (let i = 0; i < this.hand.length; i++) {
            const card = this.hand[i];
            let total = 1;
            let rep = 0;
            while (rep < total) {
                let hDollars = 0;
                let blueFired = false;
                if (!card.debuff) {
                    if (card.enhancement === "m_gold") hDollars = 3;
                    if (card.seal === "Blue" && this.consumables.length + planetTriggers < this.consumableSlots) {
                        planetTriggers++;
                        blueFired = true;
                    }
                }
                if (rep === 0) {
                    const has = hDollars > 0 || blueFired;
                    if (card.seal === "Red" && !card.debuff && has) total += 1;
                    if (has) {
                        for (let m = 0; m < this.jokers.length; m++) {
                            const r = resolveEffectiveJoker(this.jokers, m);
                            if (r && this.jokers[r.idx].id === "j_mime") total += 1;
                        }
                    }
                }
                this.dollars += hDollars;
                rep++;
            }
        }

        const jokerDollars = getJokerDollarBonus(this.jokers, this.jokerEnv());
        if (this.lastHandPlayed) {
            for (let i = 0; i < planetTriggers; i++) {
                this.addConsumable(planetForHand(this.lastHandPlayed));
            }
        }

        // Cashout breakdown
        const blindDollars = this.chips >= blind.chips ? this.blindReward(blindProto) : 0;
        const handsBonus =
            this.handsLeft > 0 && !(this.challengeRules && this.challengeRules.noExtraHandMoney)
                ? this.handsLeft * this.moneyPerHand
                : 0;
        const discardsBonus =
            this.discardsLeft > 0 && this.moneyPerDiscard !== 0 ? this.discardsLeft * this.moneyPerDiscard : 0;
        let investmentDollars = 0;
        if (this.lastBlindBoss) {
            /** @type {TagInstance[]} */
            const keptTags = [];
            for (let i = 0; i < this.tags.length; i++) {
                if (this.tags[i].id === "tag_investment") investmentDollars += 25;
                else keptTags.push(this.tags[i]);
            }
            this.tags = keptTags;
        }
        const anaglyphTag = !!this.deckDef.config.anaglyph && this.lastBlindBoss;
        let interestDollars = 0;
        if (this.dollars >= 5 && !this.noInterest) {
            interestDollars =
                this.interestAmount * Math.min(Math.floor(this.dollars / 5), Math.floor(this.interestCap / 5));
        }

        const totalCashout =
            blindDollars + handsBonus + discardsBonus + jokerDollars + investmentDollars + interestDollars;
        this.pendingCashout = totalCashout;
        this.evalBreakdown = {
            blindProto,
            blindDollars,
            handsLeft: this.handsLeft,
            handsBonus,
            discardsLeft: this.discardsLeft,
            discardsBonus,
            jokerDollars,
            investmentDollars,
            interestDollars,
            totalCashout,
        };
        if (anaglyphTag) addTag(this, "tag_double", null);

        if (blindProto.id === "bl_manacle" && !blindDisabled) this.handSize += 1;

        [this.deck, this.hand, this.discardPile].forEach((arr) => {
            for (let i = 0; i < arr.length; i++) arr[i].debuff = !!arr[i].permaDebuff;
        });

        while (this.hand.length > 0) {
            const c = this.hand.shift();
            if (c) {
                c.faceDown = false;
                c.selected = false;
                this.discardPile.push(c);
            }
        }

        if (blindProto.isBoss) {
            this.ante += 1;
            this.currentVoucher = nextVoucherKey(this, false);
            [this.deck, this.discardPile].forEach((arr) => {
                for (let i = 0; i < arr.length; i++) arr[i].playedThisAnte = false;
            });
        }

        const returned = this.discardPile.splice(0, this.discardPile.length);
        this.deck = returned.concat(this.deck);

        if (this.tempHandsize) {
            this.handSize -= this.tempHandsize;
            this.tempHandsize = null;
        }
        if (this.tempRerollCost !== null) {
            this.tempRerollCost = null;
            calculateRerollCost(this, true);
        }

        this.resetIdolCard();
        this.resetMailRank();
        this.resetAncientCard();
        this.resetCastleCard();

        for (let i = 0; i < this.jokers.length; i++) {
            this.jokers[i].flipped = false;
            this.setJokerDebuffed(i, false);
        }
        this.forcedCard = null;
        this.state = "ROUND_EVAL";
        this.emitEvent("round_win", {
            blindProto,
            round: this.round,
            handsPlayedRound: this.handsPlayedRound,
            discardsUsedRound: this.discardsUsedRound,
            lastHandPlayed: this.lastHandPlayed,
            defeatedAnte,
        });
        if (blindProto.isBoss) {
            this.emitEvent("ante_up", { ante: this.ante });
        }
        if (this.won && blindProto.isBoss && this.ante === WIN_ANTE + 1 && !this.endless) {
            this.emitEvent("win", {
                deckKey: this.deckKey,
                stakeLevel: this.stakeLevel,
                challengeId: this.challengeId,
                seeded: this.seeded,
                round: this.round,
                handsPlayedTotal: this.handsPlayedTotal,
                everHadFiveOrMoreJokers: this.everHadFiveOrMoreJokers,
            });
        }
    }

    /**
     * @returns {ActionResult}
     */
    cashOut() {
        if (this.state !== "ROUND_EVAL") return { ok: false, error: "Wrong state" };
        this.rng.pseudoshuffle(this.deck, "cashout" + this.ante);
        this.discardsLeft = Math.max(0, this.roundResetsDiscards);
        this.handsLeft = Math.max(1, this.roundResetsHands);
        this.shopFree = false;
        this.shopD6ed = false;

        this.dollars += this.pendingCashout;
        this.pendingCashout = 0;
        this.chips = 0;

        const wasBoss = !!(this.activeBlind && this.activeBlind.proto.isBoss);
        if (this.activeBlind) {
            if (this.activeBlind.id === "bl_small") this.smallDefeated = true;
            else if (this.activeBlind.id === "bl_big") this.bigDefeated = true;
        }
        this.activeBlind = null;

        if (wasBoss) {
            this.blindAnte = this.ante;
            this.blindTagSmall = nextTagKey(this);
            this.blindTagBig = nextTagKey(this);
            this.smallDefeated = false;
            this.bigDefeated = false;
            this.smallSkipped = false;
            this.bigSkipped = false;
            this.bossChoice = getNewBoss(this.rng, this.bossesUsed, this.ante, WIN_ANTE, this.bannedKeys);
            this.bossRerolled = false;
        }

        if (!this.smallDefeated && !this.smallSkipped) this.blindOnDeck = "Small";
        else if (!this.bigDefeated && !this.bigSkipped) this.blindOnDeck = "Big";
        else this.blindOnDeck = "Boss";

        if (this.won && !this.endless) {
            this.state = "WON";
        } else {
            this.state = "SHOP";
            generateShop(this);
        }
        return { ok: true };
    }

    /**
     * @returns {ActionResult}
     */
    enterEndlessMode() {
        if (this.state !== "WON") return { ok: false, error: "Wrong state" };
        this.endless = true;
        this.state = "SHOP";
        generateShop(this);
        return { ok: true };
    }

    /**
     * @returns {boolean}
     */
    canRerollShop() {
        return (
            this.state === "SHOP" && (this.dollars - this.bankruptAt - this.rerollCost >= 0 || this.rerollCost === 0)
        );
    }

    /** @returns {ActionResult} */
    rerollShop() {
        return rerollShop(this);
    }
    /**
     * @param {number} slot
     * @param {boolean} [andUse]
     * @param {readonly number[]} [targets]
     * @returns {ActionResult}
     */
    buyShopItem(slot, andUse, targets) {
        return buyShopItem(this, slot, andUse, targets);
    }
    /**
     * @param {number} slot
     * @returns {ActionResult}
     */
    redeemVoucher(slot) {
        return redeemVoucher(this, slot);
    }
    /**
     * @param {number} slot
     * @returns {ActionResult}
     */
    buyPack(slot) {
        return buyPack(this, slot);
    }
    /**
     * @param {number} idx
     * @param {readonly number[]} [targets]
     * @returns {ActionResult}
     */
    pickPackItem(idx, targets) {
        return pickPackItem(this, idx, targets);
    }
    /** @returns {ActionResult} */
    skipPack() {
        return skipPack(this);
    }
    /** @returns {ActionResult} */
    leaveShop() {
        return leaveShop(this);
    }
    /**
     * @param {number} idx
     * @returns {ActionResult}
     */
    sellJoker(idx) {
        return sellJoker(this, idx);
    }
    /**
     * @param {number} idx
     * @returns {ActionResult}
     */
    sellConsumable(idx) {
        return sellConsumable(this, idx);
    }

    /**
     * @param {number} idx
     * @param {readonly number[]} [targets]
     * @returns {ActionResult}
     */
    useConsumable(idx, targets) {
        const c = this.consumables[idx];
        if (!c) return { ok: false, error: "Invalid slot" };
        const check = canUseConsumable(this, c.id, targets || []);
        if (!check.ok) return { ok: false, error: check.reason };
        this.consumables.splice(idx, 1);
        if (c.negative) this.consumableSlots -= 1;
        const res = this.useConsumableKeyDirect(c.id, targets || []);
        this.removeUsed(c.id);
        this.emitEvent("discover", { key: c.id, kind: c.set || "Consumable" });
        this.emitEvent("consumable_used", { key: c.id, set: c.set || "Consumable" });
        this.emitEvent("modify_deck", {});
        this.emitEvent("modify_jokers", {});
        return res;
    }

    /**
     * @param {string} key
     * @param {readonly number[]} targets
     * @returns {ActionResult}
     */
    useConsumableKeyDirect(key, targets) {
        return useConsumableKey(this, key, targets, {
            jokerSellValue: (j) => jokerSellCost(j, this.discountPercent),
            addConsumable: (k) => this.addConsumable(k),
            createConsumableKey: (set, app, s) => createConsumableKey(this, set, app, s),
            createJoker: (r, leg, app, area) => createJokerForRun(this, r, leg, app, area),
            addJoker: (j) => {
                this.addJoker(j);
                if (j && j.id) this.emitEvent("discover", { key: j.id, kind: "Joker" });
            },
            addCopiedJoker: (j) => {
                this.addCopiedJoker(j);
                if (j && j.id) this.emitEvent("discover", { key: j.id, kind: "Joker" });
            },
            removeJokerAt: (i) => this.removeJokerAt(i),
            addUsed: (k) => this.addUsed(k),
            resolveEffective: (i) => resolveEffectiveJoker(this.jokers, i),
        });
    }

    /**
     * @param {ShopItemOffer} item
     * @returns {number}
     */
    getShopItemCost(item) {
        return shopItemCost(this, item);
    }
    /**
     * @param {string} key
     * @returns {number}
     */
    getVoucherCost(key) {
        return voucherCost(this, key);
    }
    /**
     * @param {PackOffer} offer
     * @returns {number}
     */
    getPackCost(offer) {
        return packCost(this, offer);
    }
    /**
     * @param {JokerInstance} j
     * @returns {number}
     */
    getJokerSellValue(j) {
        return jokerSellCost(j, this.discountPercent);
    }
    /**
     * @param {ConsumableInstance} c
     * @returns {number}
     */
    getConsumableSellValue(c) {
        return consumableSellValue(this, c);
    }
}
