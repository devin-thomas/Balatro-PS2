import js from "@eslint/js";
import globals from "globals";

export default [
    {
        ignores: ["src/main.js", "build/**", "node_modules/**", "tools/reference_dump/**", "runtime/**"],
    },
    js.configs.recommended,
    {
        files: ["src/entry.js", "src/engine/**/*.js", "src/ui/**/*.js"],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: "module",
            globals: {
                ...globals.es2022,
                Screen: "readonly",
                Draw: "readonly",
                Font: "readonly",
                Image: "readonly",
                Color: "readonly",
                Sound: "readonly",
                Pads: "readonly",
                IOP: "readonly",
                System: "readonly",
                std: "readonly",
                os: "readonly",
                LINEAR: "readonly",
                NEAREST: "readonly",
                DATA_LOC_META: "readonly",
                DATA_UNLOCK_TEXTS: "readonly",
                DATA_JOKERS_LOC: "readonly",
                DATA_TAROTS_LOC: "readonly",
                DATA_PLANETS_LOC: "readonly",
                DATA_SPECTRALS_LOC: "readonly",
                DATA_VOUCHERS_LOC: "readonly",
                DATA_BOOSTERS_LOC: "readonly",
                DATA_TAGS_LOC: "readonly",
                DATA_BLINDS_LOC: "readonly",
                DATA_POKER_HANDS: "readonly",
                DATA_DECKS_LOC: "readonly",
                DATA_STAKES_LOC: "readonly",
                DATA_CHALLENGES_LOC: "readonly",
                DATA_CHALLENGE_RULES: "readonly",
                DATA_ENHANCEMENTS_LOC: "readonly",
            },
        },
        rules: {
            "prefer-const": "off",
            "no-var": "error",
            eqeqeq: ["error", "always"],
            "no-unused-vars": ["error", { argsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" }],
            "no-empty": ["error", { allowEmptyCatch: true }],
        },
    },
    {
        files: ["web/**/*.js"],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: "module",
            globals: {
                ...globals.browser,
                JSZip: "readonly",
            },
        },
        rules: {
            "prefer-const": "off",
            "no-var": "error",
            eqeqeq: ["error", "always"],
            "no-unused-vars": ["error", { argsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" }],
            "no-empty": ["error", { allowEmptyCatch: true }],
        },
    },
    {
        files: ["scripts/**/*.mjs", "tests/**/*.mjs"],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: "module",
            globals: {
                ...globals.node,
            },
        },
        rules: {
            "prefer-const": "off",
            "no-var": "error",
            eqeqeq: ["error", "always"],
            "no-unused-vars": ["error", { argsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" }],
            "no-empty": ["error", { allowEmptyCatch: true }],
        },
    },
];
