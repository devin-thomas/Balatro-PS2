// Minimal synthetic balatro_data.js fixture for QuickJS smoke testing (BYOG-clean, no copyrighted prose).

export const POKER_HANDS = [
    { id: "High Card", name: "High Card", desc: ["Synthetic high card hand"] },
    { id: "Pair", name: "Pair", desc: ["Synthetic pair hand"] },
    { id: "Two Pair", name: "Two Pair", desc: ["Synthetic two pair hand"] },
    { id: "Three of a Kind", name: "Three of a Kind", desc: ["Synthetic three of a kind hand"] },
    { id: "Straight", name: "Straight", desc: ["Synthetic straight hand"] },
    { id: "Flush", name: "Flush", desc: ["Synthetic flush hand"] },
    { id: "Full House", name: "Full House", desc: ["Synthetic full house hand"] },
    { id: "Four of a Kind", name: "Four of a Kind", desc: ["Synthetic four of a kind hand"] },
    { id: "Straight Flush", name: "Straight Flush", desc: ["Synthetic straight flush hand"] },
];

export const DECKS = [{ id: "b_red", name: "Red Deck", desc: ["Synthetic starter deck"] }];

export const BLINDS = [
    { id: "bl_small", name: "Small Blind", desc: ["Synthetic small blind"] },
    { id: "bl_big", name: "Big Blind", desc: ["Synthetic big blind"] },
    { id: "bl_hook", name: "The Hook", desc: ["Synthetic boss blind"] },
];

export const ENHANCEMENTS = {
    m_bonus: { id: "m_bonus", name: "Bonus Card", desc: ["Synthetic bonus card"] },
    m_mult: { id: "m_mult", name: "Mult Card", desc: ["Synthetic mult card"] },
};

export const JOKERS = [{ id: "j_joker", name: "Test Joker", desc: ["+4 Mult"] }];
export const TAROTS = [{ id: "c_fool", name: "Test Tarot", desc: ["Synthetic tarot"] }];
export const PLANETS = [
    { id: "c_pluto", name: "Test Planet", desc: ["(lvl.1) Synthetic planet"], hand_type: "High Card" },
];
export const SPECTRALS = [{ id: "c_familiar", name: "Test Spectral", desc: ["Synthetic spectral"] }];
export const VOUCHERS = [{ id: "v_overstock_norm", name: "Test Voucher", desc: ["Synthetic voucher"] }];
export const BOOSTERS = [{ id: "p_arcana_normal_1", name: "Test Pack", desc: ["Synthetic booster"] }];
export const TAGS = [{ id: "tag_uncommon", name: "Test Tag", desc: ["Synthetic tag"] }];
export const STAKES = [{ id: "stake_white", name: "White Stake", desc: ["Synthetic base stake"] }];
export const CHALLENGES = [{ id: "c_omelette_1", name: "Test Challenge", desc: ["Synthetic challenge"] }];
export const CHALLENGE_RULES = { ch_m_dollars: ["Synthetic dollar rule"] };
