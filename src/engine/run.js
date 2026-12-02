// Full Balatro Run state machine ported from sim/core/src/run.rs.

import { RngState, generateRandomSeed } from "./rng.js";
import { createHandsTable, levelUpHand, visibleHandsInPairsOrder, sortCards } from "./cards.js";
import { DECK_BY_ID } from "./items_data.js";
import { getStakeModifiers } from "./stakes.js";
import { startingParams, buildDeck } from "./decks.js";
import { getNewBoss, getBlindChipsRequirement } from "./blinds.js";
import { createJokerInstance, findJoker, resolveEffectiveJoker, jokerSellCost } from "./jokers.js";
import { CHALLENGE_BY_ID, buildChallengeDeck } from "./challenges.js";
import { elementIndex } from "./pools.js";
import { canUseConsumable, useConsumableKey } from "./consumables.js";
import {
    applyTags,
    applyNewBlindChoiceTags,
    nextVoucherKey,
    nextTagKey,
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
import {
    jokerPassivesOnImpl,
    jokerPassivesOffImpl,
    setJokerDebuffedImpl,
    jokerSellingCardPassImpl,
    validResetCardsImpl,
    resetIdolCardImpl,
    resetMailRankImpl,
    resetAncientCardImpl,
    resetCastleCardImpl,
    jokerEnvImpl,
    applyJokerOutboxImpl,
} from "./run_joker_state.js";
import {
    selectBlindImpl,
    drawToHandImpl,
    disableBossImpl,
    skipBlindImpl,
    rerollBossImpl,
    previewSelectedHandImpl,
    playSelectedHandImpl,
    discardSelectedCardsImpl,
    discardCardsInternalImpl,
    endRoundImpl,
    cashOutImpl,
} from "./run_round.js";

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

    /** @param {string} key @returns {void} */
    applyVoucher(key) {
        applyVoucherEffect(this, key);
    }
    /** @returns {boolean} */
    canRerollBoss() {
        return (
            this.state === "BLIND_SELECT" &&
            this.dollars - this.bankruptAt - 10 >= 0 &&
            (!!this.usedVouchers["v_retcon"] || (!!this.usedVouchers["v_directors_cut"] && !this.bossRerolled))
        );
    }
    /** @param {HandSortMode} mode @returns {void} */
    sortHand(mode) {
        this.handSort = mode;
        sortCards(this.hand, this.handSort);
    }
    /** @param {number} from @param {number} to @returns {boolean} */
    moveHandCard(from, to) {
        if (from < 0 || from >= this.hand.length || to < 0 || to >= this.hand.length || from === to) return false;
        const c = this.hand.splice(from, 1)[0];
        this.hand.splice(to, 0, c);
        return true;
    }
    /** @param {number} from @param {number} to @returns {boolean} */
    moveJoker(from, to) {
        if (from < 0 || from >= this.jokers.length || to < 0 || to >= this.jokers.length || from === to) return false;
        if (this.jokers[from].pinned || this.jokers[to].pinned) return false;
        const j = this.jokers.splice(from, 1)[0];
        this.jokers.splice(to, 0, j);
        return true;
    }
    /** @param {JokerInstance} j @returns {void} */
    jokerPassivesOn(j) {
        jokerPassivesOnImpl(this, j);
    }
    /** @param {JokerInstance} j @returns {void} */
    jokerPassivesOff(j) {
        jokerPassivesOffImpl(this, j);
    }
    /** @param {number} idx @param {boolean} debuff @returns {void} */
    setJokerDebuffed(idx, debuff) {
        setJokerDebuffedImpl(this, idx, debuff);
    }
    /** @returns {void} */
    jokerSellingCardPass() {
        jokerSellingCardPassImpl(this);
    }
    /** @returns {{ sortId: number, rank: number, suit: Suit }[]} */
    validResetCards() {
        return validResetCardsImpl(this);
    }
    /** @returns {void} */
    resetIdolCard() {
        resetIdolCardImpl(this);
    }
    /** @returns {void} */
    resetMailRank() {
        resetMailRankImpl(this);
    }
    /** @returns {void} */
    resetAncientCard() {
        resetAncientCardImpl(this);
    }
    /** @returns {void} */
    resetCastleCard() {
        resetCastleCardImpl(this);
    }
    /** @param {readonly Card[]} [inPlay] @returns {JokerEnv} */
    jokerEnv(inPlay) {
        return jokerEnvImpl(this, inPlay);
    }
    /** @param {JokerOutbox} out @returns {void} */
    applyJokerOutbox(out) {
        applyJokerOutboxImpl(this, out);
    }
    /** @returns {ActionResult} */
    selectBlind() {
        return selectBlindImpl(this);
    }
    /** @returns {void} */
    drawToHand() {
        drawToHandImpl(this);
    }
    /** @returns {void} */
    disableBoss() {
        disableBossImpl(this);
    }
    /** @returns {ActionResult} */
    skipBlind() {
        return skipBlindImpl(this);
    }
    /** @returns {ActionResult} */
    rerollBoss() {
        return rerollBossImpl(this);
    }
    /** @returns {HandPreview | null} */
    previewSelectedHand() {
        return previewSelectedHandImpl(this);
    }
    /** @returns {ActionResult} */
    playSelectedHand() {
        return playSelectedHandImpl(this);
    }
    /** @returns {ActionResult} */
    discardSelectedCards() {
        return discardSelectedCardsImpl(this);
    }
    /** @param {Card[]} cards @param {boolean} hook @returns {void} */
    discardCardsInternal(cards, hook) {
        discardCardsInternalImpl(this, cards, hook);
    }
    /** @returns {void} */
    endRound() {
        endRoundImpl(this);
    }
    /** @returns {ActionResult} */
    cashOut() {
        return cashOutImpl(this);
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
