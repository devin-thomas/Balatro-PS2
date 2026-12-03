// Profile progression, collection unlocks, C+/C++ Stake Stickers, and PS2 Memory Card persistence.

export {
    SAVE_VERSION,
    SAVE_PATHS,
    LOCKED_DECK_KEYS,
    LOCKED_VOUCHER_KEYS,
    LEGENDARY_JOKER_KEYS,
    LOCKED_JOKER_KEYS,
    DECK_UNLOCK_DESC_EN,
    createEmptyProfile,
    normalizeProfile,
    createDefaultSaveData,
    normalizeSaveData,
    isKeyInitiallyLocked,
    isKeyUnlocked,
    isKeyDiscovered,
    getUnlockedKeysMap,
    getDeckMaxStake,
    getJokerMaxStake,
    isStakeUnlockedForDeck,
    countDistinctDeckWins,
    areChallengesUnlocked,
    isChallengeCompleted,
    computeProgressMetrics,
    toggleProfileUnlockAll,
    resetProfile,
    recordRunEvent,
} from "./profile_core.js";

export { getLastSaveStatus, loadSaveData, persistSaveData } from "./profile_storage.js";
