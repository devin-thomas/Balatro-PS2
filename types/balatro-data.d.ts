export {};

declare global {
    interface BalatroLocEntry {
        id: string;
        name: string;
        desc?: readonly string[];
        unlock?: readonly string[];
        name_en?: string;
        desc_en?: readonly string[];
        unlock_en?: readonly string[];
        hand?: string;
    }

    type ChallengeRuleMap = Record<string, readonly string[] | { en?: readonly string[]; pt?: readonly string[] }>;

    const DATA_LOC_META: Record<string, unknown>;
    const DATA_UNLOCK_TEXTS: Record<string, readonly string[]>;
    const DATA_JOKERS_LOC: readonly BalatroLocEntry[];
    const DATA_TAROTS_LOC: readonly BalatroLocEntry[];
    const DATA_PLANETS_LOC: readonly BalatroLocEntry[];
    const DATA_SPECTRALS_LOC: readonly BalatroLocEntry[];
    const DATA_VOUCHERS_LOC: readonly BalatroLocEntry[];
    const DATA_BOOSTERS_LOC: readonly BalatroLocEntry[];
    const DATA_TAGS_LOC: readonly BalatroLocEntry[];
    const DATA_BLINDS_LOC: readonly BalatroLocEntry[];
    const DATA_POKER_HANDS: readonly BalatroLocEntry[];
    const DATA_DECKS_LOC: readonly BalatroLocEntry[];
    const DATA_STAKES_LOC: readonly BalatroLocEntry[];
    const DATA_CHALLENGES_LOC: readonly BalatroLocEntry[];
    const DATA_CHALLENGE_RULES: ChallengeRuleMap;
    const DATA_ENHANCEMENTS_LOC: Record<string, BalatroLocEntry>;
}

declare module "balatro_data.js" {
    export const POKER_HANDS: readonly BalatroLocEntry[];
    export const DECKS: readonly BalatroLocEntry[];
    export const BLINDS: readonly BalatroLocEntry[];
    export const ENHANCEMENTS: Record<string, BalatroLocEntry>;
    export const JOKERS: readonly BalatroLocEntry[];
    export const TAROTS: readonly BalatroLocEntry[];
    export const PLANETS: readonly BalatroLocEntry[];
    export const SPECTRALS: readonly BalatroLocEntry[];
    export const VOUCHERS: readonly BalatroLocEntry[];
    export const BOOSTERS: readonly BalatroLocEntry[];
    export const TAGS: readonly BalatroLocEntry[];
    export const STAKES: readonly BalatroLocEntry[];
    export const CHALLENGES: readonly BalatroLocEntry[];
    export const CHALLENGE_RULES: ChallengeRuleMap;
}
