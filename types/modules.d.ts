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
