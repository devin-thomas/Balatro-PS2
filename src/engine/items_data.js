// Static metadata registry ported from sim/core/src/items_gen.rs, blinds.rs, decks.rs, stakes.rs.
// Zero copyrighted text — localized names/descriptions are loaded from balatro_data.js at runtime.

/** @typedef {import("./contracts.js").Enhancement} Enhancement */
/** @typedef {import("./contracts.js").EnhancementDef} EnhancementDef */
/** @typedef {import("./contracts.js").JokerDef} JokerDef */
/** @typedef {import("./contracts.js").ConsumableDef} ConsumableDef */
/** @typedef {import("./contracts.js").VoucherDef} VoucherDef */
/** @typedef {import("./contracts.js").BoosterDef} BoosterDef */
/** @typedef {import("./contracts.js").TagDef} TagDef */
/** @typedef {import("./contracts.js").BlindDef} BlindDef */
/** @typedef {import("./contracts.js").DeckDef} DeckDef */
/** @typedef {import("./contracts.js").StakeDef} StakeDef */

/** @type {readonly Enhancement[]} */
export const ENHANCED_POOL = [
    "m_bonus",
    "m_mult",
    "m_wild",
    "m_glass",
    "m_steel",
    "m_stone",
    "m_gold",
    "m_lucky",
];

/** @type {Record<Enhancement, EnhancementDef>} */
export const ENHANCEMENTS = {
    m_bonus: { id: "m_bonus", name: "Bonus Card", gx: 1, gy: 1 },
    m_mult:  { id: "m_mult",  name: "Mult Card",  gx: 2, gy: 1 },
    m_wild:  { id: "m_wild",  name: "Wild Card",  gx: 3, gy: 1 },
    m_glass: { id: "m_glass", name: "Glass Card", gx: 5, gy: 1 },
    m_steel: { id: "m_steel", name: "Steel Card", gx: 6, gy: 1 },
    m_stone: { id: "m_stone", name: "Stone Card", gx: 5, gy: 0 },
    m_gold:  { id: "m_gold",  name: "Gold Card",  gx: 6, gy: 0 },
    m_lucky: { id: "m_lucky", name: "Lucky Card", gx: 4, gy: 1 },
};

/** @type {readonly JokerDef[]} */
export const JOKER_DEFS = [
  {
    "id": "j_joker",
    "name": "Joker",
    "rarity": 1,
    "cost": 2,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 0,
    "gy": 0,
    "config": {
      "mult": 4
    }
  },
  {
    "id": "j_greedy_joker",
    "name": "Greedy Joker",
    "rarity": 1,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 1,
    "gy": 1,
    "config": {
      "extra": {
        "s_mult": 3,
        "suit": "Diamonds"
      }
    }
  },
  {
    "id": "j_lusty_joker",
    "name": "Lusty Joker",
    "rarity": 1,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 2,
    "gy": 1,
    "config": {
      "extra": {
        "s_mult": 3,
        "suit": "Hearts"
      }
    }
  },
  {
    "id": "j_wrathful_joker",
    "name": "Wrathful Joker",
    "rarity": 1,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 3,
    "gy": 1,
    "config": {
      "extra": {
        "s_mult": 3,
        "suit": "Spades"
      }
    }
  },
  {
    "id": "j_gluttenous_joker",
    "name": "Gluttonous Joker",
    "rarity": 1,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 4,
    "gy": 1,
    "config": {
      "extra": {
        "s_mult": 3,
        "suit": "Clubs"
      }
    }
  },
  {
    "id": "j_jolly",
    "name": "Jolly Joker",
    "rarity": 1,
    "cost": 3,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 2,
    "gy": 0,
    "config": {
      "t_mult": 8,
      "type": "Pair"
    }
  },
  {
    "id": "j_zany",
    "name": "Zany Joker",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 3,
    "gy": 0,
    "config": {
      "t_mult": 12,
      "type": "Three of a Kind"
    }
  },
  {
    "id": "j_mad",
    "name": "Mad Joker",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 4,
    "gy": 0,
    "config": {
      "t_mult": 10,
      "type": "Two Pair"
    }
  },
  {
    "id": "j_crazy",
    "name": "Crazy Joker",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 5,
    "gy": 0,
    "config": {
      "t_mult": 12,
      "type": "Straight"
    }
  },
  {
    "id": "j_droll",
    "name": "Droll Joker",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 6,
    "gy": 0,
    "config": {
      "t_mult": 10,
      "type": "Flush"
    }
  },
  {
    "id": "j_sly",
    "name": "Sly Joker",
    "rarity": 1,
    "cost": 3,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 10,
    "gy": 8,
    "config": {
      "t_chips": 50,
      "type": "Pair"
    }
  },
  {
    "id": "j_wily",
    "name": "Wily Joker",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 11,
    "gy": 8,
    "config": {
      "t_chips": 100,
      "type": "Three of a Kind"
    }
  },
  {
    "id": "j_clever",
    "name": "Clever Joker",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 12,
    "gy": 8,
    "config": {
      "t_chips": 80,
      "type": "Two Pair"
    }
  },
  {
    "id": "j_devious",
    "name": "Devious Joker",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 13,
    "gy": 8,
    "config": {
      "t_chips": 100,
      "type": "Straight"
    }
  },
  {
    "id": "j_crafty",
    "name": "Crafty Joker",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 14,
    "gy": 8,
    "config": {
      "t_chips": 80,
      "type": "Flush"
    }
  },
  {
    "id": "j_half",
    "name": "Half Joker",
    "rarity": 1,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 7,
    "gy": 0,
    "config": {
      "extra": {
        "mult": 20,
        "size": 3
      }
    }
  },
  {
    "id": "j_stencil",
    "name": "Joker Stencil",
    "rarity": 2,
    "cost": 8,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 7,
    "gy": 3,
    "config": {}
  },
  {
    "id": "j_four_fingers",
    "name": "Four Fingers",
    "rarity": 2,
    "cost": 7,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 6,
    "gy": 4,
    "config": {}
  },
  {
    "id": "j_mime",
    "name": "Mime",
    "rarity": 2,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 14,
    "gy": 0,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "j_credit_card",
    "name": "Credit Card",
    "rarity": 1,
    "cost": 1,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 0,
    "gy": 1,
    "config": {
      "extra": 20
    }
  },
  {
    "id": "j_ceremonial",
    "name": "Ceremonial Dagger",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": false,
    "eternalCompat": true,
    "gx": 10,
    "gy": 3,
    "config": {
      "mult": 0
    }
  },
  {
    "id": "j_banner",
    "name": "Banner",
    "rarity": 1,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 6,
    "gy": 1,
    "config": {
      "extra": 30
    }
  },
  {
    "id": "j_mystic_summit",
    "name": "Mystic Summit",
    "rarity": 1,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 7,
    "gy": 1,
    "config": {
      "extra": {
        "mult": 15,
        "d_remaining": 0
      }
    }
  },
  {
    "id": "j_marble",
    "name": "Marble Joker",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 8,
    "gy": 1,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "j_loyalty_card",
    "name": "Loyalty Card",
    "rarity": 2,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 9,
    "gy": 1,
    "config": {
      "extra": {
        "Xmult": 4,
        "every": 5,
        "remaining": "\"5"
      }
    }
  },
  {
    "id": "j_8_ball",
    "name": "8 Ball",
    "rarity": 1,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 5,
    "gy": 3,
    "config": {
      "extra": 4
    }
  },
  {
    "id": "j_misprint",
    "name": "Misprint",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 11,
    "gy": 1,
    "config": {
      "extra": {
        "max": 23,
        "min": 0
      }
    }
  },
  {
    "id": "j_dusk",
    "name": "Dusk",
    "rarity": 2,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 14,
    "gy": 4,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "j_raised_fist",
    "name": "Raised Fist",
    "rarity": 1,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 13,
    "gy": 1,
    "config": {}
  },
  {
    "id": "j_chaos",
    "name": "Chaos the Clown",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 1,
    "gy": 0,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "j_fibonacci",
    "name": "Fibonacci",
    "rarity": 2,
    "cost": 8,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 6,
    "gy": 3,
    "config": {
      "extra": 8
    }
  },
  {
    "id": "j_steel_joker",
    "name": "Steel Joker",
    "rarity": 2,
    "cost": 7,
    "enhancementGate": "m_steel",
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 12,
    "gy": 1,
    "config": {
      "extra": 0.2
    }
  },
  {
    "id": "j_scary_face",
    "name": "Scary Face",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 2,
    "gy": 2,
    "config": {
      "extra": 30
    }
  },
  {
    "id": "j_abstract",
    "name": "Abstract Joker",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 3,
    "gy": 2,
    "config": {
      "extra": 3
    }
  },
  {
    "id": "j_delayed_grat",
    "name": "Delayed Gratification",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 4,
    "gy": 2,
    "config": {
      "extra": 2
    }
  },
  {
    "id": "j_hack",
    "name": "Hack",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 10,
    "gy": 1,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "j_pareidolia",
    "name": "Pareidolia",
    "rarity": 2,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 6,
    "gy": 2,
    "config": {}
  },
  {
    "id": "j_gros_michel",
    "name": "Gros Michel",
    "rarity": 1,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": "gros_michel_extinct",
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": false,
    "gx": 7,
    "gy": 4,
    "config": {
      "extra": {
        "odds": 6,
        "mult": 15
      }
    }
  },
  {
    "id": "j_even_steven",
    "name": "Even Steven",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 8,
    "gy": 2,
    "config": {
      "extra": 4
    }
  },
  {
    "id": "j_odd_todd",
    "name": "Odd Todd",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 9,
    "gy": 2,
    "config": {
      "extra": 31
    }
  },
  {
    "id": "j_scholar",
    "name": "Scholar",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 10,
    "gy": 2,
    "config": {
      "extra": {
        "mult": 4,
        "chips": 20
      }
    }
  },
  {
    "id": "j_business",
    "name": "Business Card",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 11,
    "gy": 2,
    "config": {
      "extra": 2
    }
  },
  {
    "id": "j_supernova",
    "name": "Supernova",
    "rarity": 1,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 12,
    "gy": 2,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "j_ride_the_bus",
    "name": "Ride the Bus",
    "rarity": 1,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": false,
    "eternalCompat": true,
    "gx": 1,
    "gy": 4,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "j_space",
    "name": "Space Joker",
    "rarity": 2,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 8,
    "gy": 3,
    "config": {
      "extra": 4
    }
  },
  {
    "id": "j_egg",
    "name": "Egg",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 0,
    "gy": 6,
    "config": {
      "extra": 3
    }
  },
  {
    "id": "j_burglar",
    "name": "Burglar",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 1,
    "gy": 6,
    "config": {
      "extra": 3
    }
  },
  {
    "id": "j_blackboard",
    "name": "Blackboard",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 2,
    "gy": 6,
    "config": {
      "extra": 3
    }
  },
  {
    "id": "j_runner",
    "name": "Runner",
    "rarity": 1,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": false,
    "eternalCompat": true,
    "gx": 3,
    "gy": 6,
    "config": {
      "extra": {
        "chips": 0,
        "chip_mod": 15
      }
    }
  },
  {
    "id": "j_ice_cream",
    "name": "Ice Cream",
    "rarity": 1,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": false,
    "gx": 4,
    "gy": 6,
    "config": {
      "extra": {
        "chips": 100,
        "chip_mod": 5
      }
    }
  },
  {
    "id": "j_dna",
    "name": "DNA",
    "rarity": 3,
    "cost": 8,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 5,
    "gy": 6,
    "config": {}
  },
  {
    "id": "j_splash",
    "name": "Splash",
    "rarity": 1,
    "cost": 3,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 6,
    "gy": 6,
    "config": {}
  },
  {
    "id": "j_blue_joker",
    "name": "Blue Joker",
    "rarity": 1,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 7,
    "gy": 6,
    "config": {
      "extra": 2
    }
  },
  {
    "id": "j_sixth_sense",
    "name": "Sixth Sense",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 8,
    "gy": 6,
    "config": {}
  },
  {
    "id": "j_constellation",
    "name": "Constellation",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": false,
    "eternalCompat": true,
    "gx": 9,
    "gy": 6,
    "config": {
      "extra": 0.1,
      "Xmult": 1
    }
  },
  {
    "id": "j_hiker",
    "name": "Hiker",
    "rarity": 2,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 10,
    "gy": 6,
    "config": {
      "extra": 5
    }
  },
  {
    "id": "j_faceless",
    "name": "Faceless Joker",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 11,
    "gy": 6,
    "config": {
      "extra": {
        "dollars": 5,
        "faces": 3
      }
    }
  },
  {
    "id": "j_green_joker",
    "name": "Green Joker",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": false,
    "eternalCompat": true,
    "gx": 12,
    "gy": 6,
    "config": {
      "extra": {
        "hand_add": 1,
        "discard_sub": 1
      }
    }
  },
  {
    "id": "j_superposition",
    "name": "Superposition",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 13,
    "gy": 6,
    "config": {}
  },
  {
    "id": "j_todo_list",
    "name": "To Do List",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 14,
    "gy": 6,
    "config": {
      "extra": {
        "dollars": 4,
        "poker_hand": "'High"
      }
    }
  },
  {
    "id": "j_cavendish",
    "name": "Cavendish",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": "gros_michel_extinct",
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": false,
    "gx": 0,
    "gy": 7,
    "config": {
      "extra": {
        "odds": 1000,
        "Xmult": 3
      }
    }
  },
  {
    "id": "j_card_sharp",
    "name": "Card Sharp",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 1,
    "gy": 7,
    "config": {
      "extra": {
        "Xmult": 3
      }
    }
  },
  {
    "id": "j_red_card",
    "name": "Red Card",
    "rarity": 1,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": false,
    "eternalCompat": true,
    "gx": 2,
    "gy": 7,
    "config": {
      "extra": 3
    }
  },
  {
    "id": "j_madness",
    "name": "Madness",
    "rarity": 2,
    "cost": 7,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": false,
    "eternalCompat": true,
    "gx": 3,
    "gy": 7,
    "config": {
      "extra": 0.5
    }
  },
  {
    "id": "j_square",
    "name": "Square Joker",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": false,
    "eternalCompat": true,
    "gx": 4,
    "gy": 7,
    "config": {
      "extra": {
        "chips": 0,
        "chip_mod": 4
      }
    }
  },
  {
    "id": "j_seance",
    "name": "Seance",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 5,
    "gy": 7,
    "config": {
      "extra": {
        "poker_hand": "'Straight"
      }
    }
  },
  {
    "id": "j_riff_raff",
    "name": "Riff-raff",
    "rarity": 1,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 6,
    "gy": 7,
    "config": {
      "extra": 2
    }
  },
  {
    "id": "j_vampire",
    "name": "Vampire",
    "rarity": 2,
    "cost": 7,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": false,
    "eternalCompat": true,
    "gx": 7,
    "gy": 7,
    "config": {
      "extra": 0.1,
      "Xmult": 1
    }
  },
  {
    "id": "j_shortcut",
    "name": "Shortcut",
    "rarity": 2,
    "cost": 7,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 8,
    "gy": 7,
    "config": {}
  },
  {
    "id": "j_hologram",
    "name": "Hologram",
    "rarity": 2,
    "cost": 7,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": false,
    "eternalCompat": true,
    "gx": 9,
    "gy": 7,
    "config": {
      "extra": 0.25,
      "Xmult": 1
    }
  },
  {
    "id": "j_vagabond",
    "name": "Vagabond",
    "rarity": 3,
    "cost": 8,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 10,
    "gy": 7,
    "config": {
      "extra": 4
    }
  },
  {
    "id": "j_baron",
    "name": "Baron",
    "rarity": 3,
    "cost": 8,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 11,
    "gy": 7,
    "config": {
      "extra": 1.5
    }
  },
  {
    "id": "j_cloud_9",
    "name": "Cloud 9",
    "rarity": 2,
    "cost": 7,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 12,
    "gy": 7,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "j_rocket",
    "name": "Rocket",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": false,
    "eternalCompat": true,
    "gx": 13,
    "gy": 7,
    "config": {
      "extra": {
        "dollars": 1,
        "increase": 2
      }
    }
  },
  {
    "id": "j_obelisk",
    "name": "Obelisk",
    "rarity": 3,
    "cost": 8,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": false,
    "eternalCompat": true,
    "gx": 14,
    "gy": 7,
    "config": {
      "extra": 0.2,
      "Xmult": 1
    }
  },
  {
    "id": "j_midas_mask",
    "name": "Midas Mask",
    "rarity": 2,
    "cost": 7,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 0,
    "gy": 8,
    "config": {}
  },
  {
    "id": "j_luchador",
    "name": "Luchador",
    "rarity": 2,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": false,
    "gx": 1,
    "gy": 8,
    "config": {}
  },
  {
    "id": "j_photograph",
    "name": "Photograph",
    "rarity": 1,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 2,
    "gy": 8,
    "config": {
      "extra": 2
    }
  },
  {
    "id": "j_gift",
    "name": "Gift Card",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 3,
    "gy": 8,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "j_turtle_bean",
    "name": "Turtle Bean",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": false,
    "gx": 4,
    "gy": 8,
    "config": {
      "extra": {
        "h_size": 5,
        "h_mod": 1
      }
    }
  },
  {
    "id": "j_erosion",
    "name": "Erosion",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 5,
    "gy": 8,
    "config": {
      "extra": 4
    }
  },
  {
    "id": "j_reserved_parking",
    "name": "Reserved Parking",
    "rarity": 1,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 6,
    "gy": 8,
    "config": {
      "extra": {
        "odds": 2,
        "dollars": 1
      }
    }
  },
  {
    "id": "j_mail",
    "name": "Mail-In Rebate",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 7,
    "gy": 8,
    "config": {
      "extra": 5
    }
  },
  {
    "id": "j_to_the_moon",
    "name": "To the Moon",
    "rarity": 2,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 8,
    "gy": 8,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "j_hallucination",
    "name": "Hallucination",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 9,
    "gy": 8,
    "config": {
      "extra": 2
    }
  },
  {
    "id": "j_fortune_teller",
    "name": "Fortune Teller",
    "rarity": 1,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 12,
    "gy": 3,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "j_juggler",
    "name": "Juggler",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 10,
    "gy": 0,
    "config": {
      "h_size": 1
    }
  },
  {
    "id": "j_drunkard",
    "name": "Drunkard",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 11,
    "gy": 0,
    "config": {
      "d_size": 1
    }
  },
  {
    "id": "j_stone",
    "name": "Stone Joker",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": "m_stone",
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 9,
    "gy": 0,
    "config": {
      "extra": 25
    }
  },
  {
    "id": "j_golden",
    "name": "Golden Joker",
    "rarity": 1,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 14,
    "gy": 1,
    "config": {
      "extra": 4
    }
  },
  {
    "id": "j_lucky_cat",
    "name": "Lucky Cat",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": "m_lucky",
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": false,
    "eternalCompat": true,
    "gx": 0,
    "gy": 9,
    "config": {
      "Xmult": 1,
      "extra": 0.25
    }
  },
  {
    "id": "j_baseball",
    "name": "Baseball Card",
    "rarity": 3,
    "cost": 8,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 1,
    "gy": 9,
    "config": {
      "extra": 1.5
    }
  },
  {
    "id": "j_bull",
    "name": "Bull",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 2,
    "gy": 9,
    "config": {
      "extra": 2
    }
  },
  {
    "id": "j_diet_cola",
    "name": "Diet Cola",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": false,
    "gx": 3,
    "gy": 9,
    "config": {}
  },
  {
    "id": "j_trading",
    "name": "Trading Card",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 4,
    "gy": 9,
    "config": {
      "extra": 3
    }
  },
  {
    "id": "j_flash",
    "name": "Flash Card",
    "rarity": 2,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": false,
    "eternalCompat": true,
    "gx": 5,
    "gy": 9,
    "config": {
      "extra": 2,
      "mult": 0
    }
  },
  {
    "id": "j_popcorn",
    "name": "Popcorn",
    "rarity": 1,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": false,
    "gx": 6,
    "gy": 9,
    "config": {
      "mult": 20,
      "extra": 4
    }
  },
  {
    "id": "j_trousers",
    "name": "Spare Trousers",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": false,
    "eternalCompat": true,
    "gx": 9,
    "gy": 9,
    "config": {
      "extra": 2
    }
  },
  {
    "id": "j_ancient",
    "name": "Ancient Joker",
    "rarity": 3,
    "cost": 8,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 12,
    "gy": 9,
    "config": {
      "extra": 1.5
    }
  },
  {
    "id": "j_ramen",
    "name": "Ramen",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": false,
    "gx": 7,
    "gy": 9,
    "config": {
      "Xmult": 2,
      "extra": 0.01
    }
  },
  {
    "id": "j_walkie_talkie",
    "name": "Walkie Talkie",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 13,
    "gy": 9,
    "config": {
      "extra": {
        "chips": 10,
        "mult": 4
      }
    }
  },
  {
    "id": "j_selzer",
    "name": "Seltzer",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": false,
    "gx": 8,
    "gy": 9,
    "config": {
      "extra": 10
    }
  },
  {
    "id": "j_castle",
    "name": "Castle",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": false,
    "eternalCompat": true,
    "gx": 14,
    "gy": 9,
    "config": {
      "extra": {
        "chips": 0,
        "chip_mod": 3
      }
    }
  },
  {
    "id": "j_smiley",
    "name": "Smiley Face",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 11,
    "gy": 9,
    "config": {
      "extra": 5
    }
  },
  {
    "id": "j_campfire",
    "name": "Campfire",
    "rarity": 3,
    "cost": 9,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 10,
    "gy": 9,
    "config": {
      "extra": 0.25
    }
  },
  {
    "id": "j_ticket",
    "name": "Golden Ticket",
    "rarity": 1,
    "cost": 5,
    "enhancementGate": "m_gold",
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 5,
    "gy": 2,
    "config": {
      "extra": 4
    }
  },
  {
    "id": "j_mr_bones",
    "name": "Mr. Bones",
    "rarity": 2,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": false,
    "gx": 13,
    "gy": 2,
    "config": {}
  },
  {
    "id": "j_acrobat",
    "name": "Acrobat",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 12,
    "gy": 0,
    "config": {
      "extra": 3
    }
  },
  {
    "id": "j_sock_and_buskin",
    "name": "Sock and Buskin",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 13,
    "gy": 0,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "j_swashbuckler",
    "name": "Swashbuckler",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 14,
    "gy": 3,
    "config": {
      "mult": 1
    }
  },
  {
    "id": "j_troubadour",
    "name": "Troubadour",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 5,
    "gy": 1,
    "config": {
      "extra": {
        "h_size": 2,
        "h_plays": -1
      }
    }
  },
  {
    "id": "j_certificate",
    "name": "Certificate",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 13,
    "gy": 5,
    "config": {}
  },
  {
    "id": "j_smeared",
    "name": "Smeared Joker",
    "rarity": 2,
    "cost": 7,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 4,
    "gy": 4,
    "config": {}
  },
  {
    "id": "j_throwback",
    "name": "Throwback",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 0,
    "gy": 5,
    "config": {
      "extra": 0.25
    }
  },
  {
    "id": "j_hanging_chad",
    "name": "Hanging Chad",
    "rarity": 1,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 9,
    "gy": 4,
    "config": {
      "extra": 2
    }
  },
  {
    "id": "j_rough_gem",
    "name": "Rough Gem",
    "rarity": 2,
    "cost": 7,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 4,
    "gy": 5,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "j_bloodstone",
    "name": "Bloodstone",
    "rarity": 2,
    "cost": 7,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 5,
    "gy": 5,
    "config": {
      "extra": {
        "odds": 2,
        "Xmult": 1.5
      }
    }
  },
  {
    "id": "j_arrowhead",
    "name": "Arrowhead",
    "rarity": 2,
    "cost": 7,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 6,
    "gy": 5,
    "config": {
      "extra": 50
    }
  },
  {
    "id": "j_onyx_agate",
    "name": "Onyx Agate",
    "rarity": 2,
    "cost": 7,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 7,
    "gy": 5,
    "config": {
      "extra": 7
    }
  },
  {
    "id": "j_glass",
    "name": "Glass Joker",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": "m_glass",
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": false,
    "eternalCompat": true,
    "gx": 1,
    "gy": 2,
    "config": {
      "extra": 0.75,
      "Xmult": 1
    }
  },
  {
    "id": "j_ring_master",
    "name": "Showman",
    "rarity": 2,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 11,
    "gy": 3,
    "config": {}
  },
  {
    "id": "j_flower_pot",
    "name": "Flower Pot",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 0,
    "gy": 4,
    "config": {
      "extra": 3
    }
  },
  {
    "id": "j_blueprint",
    "name": "Blueprint",
    "rarity": 3,
    "cost": 10,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 0,
    "gy": 2,
    "config": {}
  },
  {
    "id": "j_wee",
    "name": "Wee Joker",
    "rarity": 3,
    "cost": 8,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": false,
    "eternalCompat": true,
    "gx": 0,
    "gy": 0,
    "config": {
      "extra": {
        "chips": 0,
        "chip_mod": 8
      }
    }
  },
  {
    "id": "j_merry_andy",
    "name": "Merry Andy",
    "rarity": 2,
    "cost": 7,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 8,
    "gy": 0,
    "config": {
      "d_size": 3,
      "h_size": -1
    }
  },
  {
    "id": "j_oops",
    "name": "Oops! All 6s",
    "rarity": 2,
    "cost": 4,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 5,
    "gy": 4,
    "config": {}
  },
  {
    "id": "j_idol",
    "name": "The Idol",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 1,
    "gy": 5,
    "config": {
      "extra": 2
    }
  },
  {
    "id": "j_seeing_double",
    "name": "Seeing Double",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 14,
    "gy": 2,
    "config": {
      "extra": 2
    }
  },
  {
    "id": "j_matador",
    "name": "Matador",
    "rarity": 2,
    "cost": 7,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 9,
    "gy": 3,
    "config": {
      "extra": 8
    }
  },
  {
    "id": "j_hit_the_road",
    "name": "Hit the Road",
    "rarity": 3,
    "cost": 8,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 13,
    "gy": 3,
    "config": {
      "extra": 0.5
    }
  },
  {
    "id": "j_duo",
    "name": "The Duo",
    "rarity": 3,
    "cost": 8,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 0,
    "gy": 3,
    "config": {
      "Xmult": 2,
      "type": "Pair"
    }
  },
  {
    "id": "j_trio",
    "name": "The Trio",
    "rarity": 3,
    "cost": 8,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 1,
    "gy": 3,
    "config": {
      "Xmult": 3,
      "type": "Three of a Kind"
    }
  },
  {
    "id": "j_family",
    "name": "The Family",
    "rarity": 3,
    "cost": 8,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 2,
    "gy": 3,
    "config": {
      "Xmult": 4,
      "type": "Four of a Kind"
    }
  },
  {
    "id": "j_order",
    "name": "The Order",
    "rarity": 3,
    "cost": 8,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 3,
    "gy": 3,
    "config": {
      "Xmult": 3,
      "type": "Straight"
    }
  },
  {
    "id": "j_tribe",
    "name": "The Tribe",
    "rarity": 3,
    "cost": 8,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 4,
    "gy": 3,
    "config": {
      "Xmult": 2,
      "type": "Flush"
    }
  },
  {
    "id": "j_stuntman",
    "name": "Stuntman",
    "rarity": 3,
    "cost": 7,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 8,
    "gy": 4,
    "config": {
      "extra": {
        "h_size": 2,
        "chip_mod": 250
      }
    }
  },
  {
    "id": "j_invisible",
    "name": "Invisible Joker",
    "rarity": 3,
    "cost": 8,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": false,
    "gx": 11,
    "gy": 4,
    "config": {
      "extra": 2
    }
  },
  {
    "id": "j_brainstorm",
    "name": "Brainstorm",
    "rarity": 3,
    "cost": 10,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 2,
    "gy": 5,
    "config": {}
  },
  {
    "id": "j_satellite",
    "name": "Satellite",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 3,
    "gy": 5,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "j_shoot_the_moon",
    "name": "Shoot the Moon",
    "rarity": 1,
    "cost": 5,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 2,
    "gy": 4,
    "config": {
      "extra": 13
    }
  },
  {
    "id": "j_drivers_license",
    "name": "Driver's License",
    "rarity": 3,
    "cost": 7,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 10,
    "gy": 4,
    "config": {
      "extra": 3
    }
  },
  {
    "id": "j_cartomancer",
    "name": "Cartomancer",
    "rarity": 2,
    "cost": 6,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 7,
    "gy": 2,
    "config": {}
  },
  {
    "id": "j_astronomer",
    "name": "Astronomer",
    "rarity": 2,
    "cost": 8,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 12,
    "gy": 4,
    "config": {}
  },
  {
    "id": "j_burnt",
    "name": "Burnt Joker",
    "rarity": 3,
    "cost": 8,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 13,
    "gy": 4,
    "config": {
      "h_size": 0,
      "extra": 4
    }
  },
  {
    "id": "j_bootstraps",
    "name": "Bootstraps",
    "rarity": 2,
    "cost": 7,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 14,
    "gy": 5,
    "config": {
      "extra": {
        "mult": 2,
        "dollars": 5
      }
    }
  },
  {
    "id": "j_caino",
    "name": "Caino",
    "rarity": 4,
    "cost": 20,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 8,
    "gy": 5,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "j_triboulet",
    "name": "Triboulet",
    "rarity": 4,
    "cost": 20,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 9,
    "gy": 5,
    "config": {
      "extra": 2
    }
  },
  {
    "id": "j_yorick",
    "name": "Yorick",
    "rarity": 4,
    "cost": 20,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 10,
    "gy": 5,
    "config": {
      "extra": {
        "xmult": 1,
        "discards": 23
      }
    }
  },
  {
    "id": "j_chicot",
    "name": "Chicot",
    "rarity": 4,
    "cost": 20,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": false,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 11,
    "gy": 5,
    "config": {}
  },
  {
    "id": "j_perkeo",
    "name": "Perkeo",
    "rarity": 4,
    "cost": 20,
    "enhancementGate": null,
    "noPoolFlag": null,
    "yesPoolFlag": null,
    "blueprintCompat": true,
    "perishableCompat": true,
    "eternalCompat": true,
    "gx": 12,
    "gy": 5,
    "config": {}
  }
];

/** @type {readonly ConsumableDef[]} */
export const TAROT_DEFS = [
  {
    "id": "c_fool",
    "name": "The Fool",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 0,
    "gy": 0,
    "config": {}
  },
  {
    "id": "c_magician",
    "name": "The Magician",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 2,
    "minHighlighted": 1,
    "hidden": false,
    "gx": 1,
    "gy": 0,
    "config": {
      "mod_conv": "m_lucky",
      "max_highlighted": 2
    }
  },
  {
    "id": "c_high_priestess",
    "name": "The High Priestess",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 2,
    "gy": 0,
    "config": {
      "planets": 2
    }
  },
  {
    "id": "c_empress",
    "name": "The Empress",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 2,
    "minHighlighted": 1,
    "hidden": false,
    "gx": 3,
    "gy": 0,
    "config": {
      "mod_conv": "m_mult",
      "max_highlighted": 2
    }
  },
  {
    "id": "c_emperor",
    "name": "The Emperor",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 4,
    "gy": 0,
    "config": {
      "tarots": 2
    }
  },
  {
    "id": "c_heirophant",
    "name": "The Hierophant",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 2,
    "minHighlighted": 1,
    "hidden": false,
    "gx": 5,
    "gy": 0,
    "config": {
      "mod_conv": "m_bonus",
      "max_highlighted": 2
    }
  },
  {
    "id": "c_lovers",
    "name": "The Lovers",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 1,
    "minHighlighted": 1,
    "hidden": false,
    "gx": 6,
    "gy": 0,
    "config": {
      "mod_conv": "m_wild",
      "max_highlighted": 1
    }
  },
  {
    "id": "c_chariot",
    "name": "The Chariot",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 1,
    "minHighlighted": 1,
    "hidden": false,
    "gx": 7,
    "gy": 0,
    "config": {
      "mod_conv": "m_steel",
      "max_highlighted": 1
    }
  },
  {
    "id": "c_justice",
    "name": "Justice",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 1,
    "minHighlighted": 1,
    "hidden": false,
    "gx": 8,
    "gy": 0,
    "config": {
      "mod_conv": "m_glass",
      "max_highlighted": 1
    }
  },
  {
    "id": "c_hermit",
    "name": "The Hermit",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 9,
    "gy": 0,
    "config": {
      "extra": 20
    }
  },
  {
    "id": "c_wheel_of_fortune",
    "name": "The Wheel of Fortune",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 0,
    "gy": 1,
    "config": {
      "extra": 4
    }
  },
  {
    "id": "c_strength",
    "name": "Strength",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 2,
    "minHighlighted": 1,
    "hidden": false,
    "gx": 1,
    "gy": 1,
    "config": {
      "mod_conv": "up_rank",
      "max_highlighted": 2
    }
  },
  {
    "id": "c_hanged_man",
    "name": "The Hanged Man",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 2,
    "minHighlighted": 1,
    "hidden": false,
    "gx": 2,
    "gy": 1,
    "config": {
      "remove_card": true,
      "max_highlighted": 2
    }
  },
  {
    "id": "c_death",
    "name": "Death",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 2,
    "minHighlighted": 2,
    "hidden": false,
    "gx": 3,
    "gy": 1,
    "config": {
      "mod_conv": "card",
      "max_highlighted": 2,
      "min_highlighted": 2
    }
  },
  {
    "id": "c_temperance",
    "name": "Temperance",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 4,
    "gy": 1,
    "config": {
      "extra": 50
    }
  },
  {
    "id": "c_devil",
    "name": "The Devil",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 1,
    "minHighlighted": 1,
    "hidden": false,
    "gx": 5,
    "gy": 1,
    "config": {
      "mod_conv": "m_gold",
      "max_highlighted": 1
    }
  },
  {
    "id": "c_tower",
    "name": "The Tower",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 1,
    "minHighlighted": 1,
    "hidden": false,
    "gx": 6,
    "gy": 1,
    "config": {
      "mod_conv": "m_stone",
      "max_highlighted": 1
    }
  },
  {
    "id": "c_star",
    "name": "The Star",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 3,
    "minHighlighted": 1,
    "hidden": false,
    "gx": 7,
    "gy": 1,
    "config": {
      "suit_conv": "Diamonds",
      "max_highlighted": 3
    }
  },
  {
    "id": "c_moon",
    "name": "The Moon",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 3,
    "minHighlighted": 1,
    "hidden": false,
    "gx": 8,
    "gy": 1,
    "config": {
      "suit_conv": "Clubs",
      "max_highlighted": 3
    }
  },
  {
    "id": "c_sun",
    "name": "The Sun",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 3,
    "minHighlighted": 1,
    "hidden": false,
    "gx": 9,
    "gy": 1,
    "config": {
      "suit_conv": "Hearts",
      "max_highlighted": 3
    }
  },
  {
    "id": "c_judgement",
    "name": "Judgement",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 0,
    "gy": 2,
    "config": {}
  },
  {
    "id": "c_world",
    "name": "The World",
    "set": "Tarot",
    "cost": 3,
    "maxHighlighted": 3,
    "minHighlighted": 1,
    "hidden": false,
    "gx": 1,
    "gy": 2,
    "config": {
      "suit_conv": "Spades",
      "max_highlighted": 3
    }
  }
];

/** @type {readonly ConsumableDef[]} */
export const PLANET_DEFS = [
  {
    "id": "c_mercury",
    "name": "Mercury",
    "set": "Planet",
    "cost": 3,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 0,
    "gy": 3,
    "config": {
      "hand_type": "Pair"
    },
    "handType": "Pair",
    "softlock": false
  },
  {
    "id": "c_venus",
    "name": "Venus",
    "set": "Planet",
    "cost": 3,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 1,
    "gy": 3,
    "config": {
      "hand_type": "Three of a Kind"
    },
    "handType": "Three of a Kind",
    "softlock": false
  },
  {
    "id": "c_earth",
    "name": "Earth",
    "set": "Planet",
    "cost": 3,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 2,
    "gy": 3,
    "config": {
      "hand_type": "Full House"
    },
    "handType": "Full House",
    "softlock": false
  },
  {
    "id": "c_mars",
    "name": "Mars",
    "set": "Planet",
    "cost": 3,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 3,
    "gy": 3,
    "config": {
      "hand_type": "Four of a Kind"
    },
    "handType": "Four of a Kind",
    "softlock": false
  },
  {
    "id": "c_jupiter",
    "name": "Jupiter",
    "set": "Planet",
    "cost": 3,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 4,
    "gy": 3,
    "config": {
      "hand_type": "Flush"
    },
    "handType": "Flush",
    "softlock": false
  },
  {
    "id": "c_saturn",
    "name": "Saturn",
    "set": "Planet",
    "cost": 3,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 5,
    "gy": 3,
    "config": {
      "hand_type": "Straight"
    },
    "handType": "Straight",
    "softlock": false
  },
  {
    "id": "c_uranus",
    "name": "Uranus",
    "set": "Planet",
    "cost": 3,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 6,
    "gy": 3,
    "config": {
      "hand_type": "Two Pair"
    },
    "handType": "Two Pair",
    "softlock": false
  },
  {
    "id": "c_neptune",
    "name": "Neptune",
    "set": "Planet",
    "cost": 3,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 7,
    "gy": 3,
    "config": {
      "hand_type": "Straight Flush"
    },
    "handType": "Straight Flush",
    "softlock": false
  },
  {
    "id": "c_pluto",
    "name": "Pluto",
    "set": "Planet",
    "cost": 3,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 8,
    "gy": 3,
    "config": {
      "hand_type": "High Card"
    },
    "handType": "High Card",
    "softlock": false
  },
  {
    "id": "c_planet_x",
    "name": "Planet X",
    "set": "Planet",
    "cost": 3,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 9,
    "gy": 2,
    "config": {
      "hand_type": "Five of a Kind",
      "softlock": true
    },
    "handType": "Five of a Kind",
    "softlock": true
  },
  {
    "id": "c_ceres",
    "name": "Ceres",
    "set": "Planet",
    "cost": 3,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 8,
    "gy": 2,
    "config": {
      "hand_type": "Flush House",
      "softlock": true
    },
    "handType": "Flush House",
    "softlock": true
  },
  {
    "id": "c_eris",
    "name": "Eris",
    "set": "Planet",
    "cost": 3,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 3,
    "gy": 2,
    "config": {
      "hand_type": "Flush Five",
      "softlock": true
    },
    "handType": "Flush Five",
    "softlock": true
  }
];

/** @type {readonly ConsumableDef[]} */
export const SPECTRAL_DEFS = [
  {
    "id": "c_familiar",
    "name": "Familiar",
    "set": "Spectral",
    "cost": 4,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 0,
    "gy": 4,
    "config": {
      "remove_card": true,
      "extra": 3
    }
  },
  {
    "id": "c_grim",
    "name": "Grim",
    "set": "Spectral",
    "cost": 4,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 1,
    "gy": 4,
    "config": {
      "remove_card": true,
      "extra": 2
    }
  },
  {
    "id": "c_incantation",
    "name": "Incantation",
    "set": "Spectral",
    "cost": 4,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 2,
    "gy": 4,
    "config": {
      "remove_card": true,
      "extra": 4
    }
  },
  {
    "id": "c_talisman",
    "name": "Talisman",
    "set": "Spectral",
    "cost": 4,
    "maxHighlighted": 1,
    "minHighlighted": 1,
    "hidden": false,
    "gx": 3,
    "gy": 4,
    "config": {
      "extra": "Gold",
      "max_highlighted": 1
    }
  },
  {
    "id": "c_aura",
    "name": "Aura",
    "set": "Spectral",
    "cost": 4,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 4,
    "gy": 4,
    "config": {}
  },
  {
    "id": "c_wraith",
    "name": "Wraith",
    "set": "Spectral",
    "cost": 4,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 5,
    "gy": 4,
    "config": {}
  },
  {
    "id": "c_sigil",
    "name": "Sigil",
    "set": "Spectral",
    "cost": 4,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 6,
    "gy": 4,
    "config": {}
  },
  {
    "id": "c_ouija",
    "name": "Ouija",
    "set": "Spectral",
    "cost": 4,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 7,
    "gy": 4,
    "config": {}
  },
  {
    "id": "c_ectoplasm",
    "name": "Ectoplasm",
    "set": "Spectral",
    "cost": 4,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 8,
    "gy": 4,
    "config": {}
  },
  {
    "id": "c_immolate",
    "name": "Immolate",
    "set": "Spectral",
    "cost": 4,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 9,
    "gy": 4,
    "config": {
      "extra": {
        "destroy": 5,
        "dollars": 20
      },
      "remove_card": true
    }
  },
  {
    "id": "c_ankh",
    "name": "Ankh",
    "set": "Spectral",
    "cost": 4,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 0,
    "gy": 5,
    "config": {
      "extra": 2
    }
  },
  {
    "id": "c_deja_vu",
    "name": "Deja Vu",
    "set": "Spectral",
    "cost": 4,
    "maxHighlighted": 1,
    "minHighlighted": 1,
    "hidden": false,
    "gx": 1,
    "gy": 5,
    "config": {
      "extra": "Red",
      "max_highlighted": 1
    }
  },
  {
    "id": "c_hex",
    "name": "Hex",
    "set": "Spectral",
    "cost": 4,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": false,
    "gx": 2,
    "gy": 5,
    "config": {
      "extra": 2
    }
  },
  {
    "id": "c_trance",
    "name": "Trance",
    "set": "Spectral",
    "cost": 4,
    "maxHighlighted": 1,
    "minHighlighted": 1,
    "hidden": false,
    "gx": 3,
    "gy": 5,
    "config": {
      "extra": "Blue",
      "max_highlighted": 1
    }
  },
  {
    "id": "c_medium",
    "name": "Medium",
    "set": "Spectral",
    "cost": 4,
    "maxHighlighted": 1,
    "minHighlighted": 1,
    "hidden": false,
    "gx": 4,
    "gy": 5,
    "config": {
      "extra": "Purple",
      "max_highlighted": 1
    }
  },
  {
    "id": "c_cryptid",
    "name": "Cryptid",
    "set": "Spectral",
    "cost": 4,
    "maxHighlighted": 1,
    "minHighlighted": 1,
    "hidden": false,
    "gx": 5,
    "gy": 5,
    "config": {
      "extra": 2,
      "max_highlighted": 1
    }
  },
  {
    "id": "c_soul",
    "name": "The Soul",
    "set": "Spectral",
    "cost": 4,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": true,
    "gx": 2,
    "gy": 2,
    "config": {}
  },
  {
    "id": "c_black_hole",
    "name": "Black Hole",
    "set": "Spectral",
    "cost": 4,
    "maxHighlighted": 0,
    "minHighlighted": 0,
    "hidden": true,
    "gx": 9,
    "gy": 3,
    "config": {}
  }
];

/** @type {readonly VoucherDef[]} */
export const VOUCHER_DEFS = [
  {
    "id": "v_overstock_norm",
    "name": "Overstock",
    "cost": 10,
    "requires": null,
    "gx": 0,
    "gy": 0,
    "config": {}
  },
  {
    "id": "v_overstock_plus",
    "name": "Overstock Plus",
    "cost": 10,
    "requires": "v_overstock_norm",
    "gx": 0,
    "gy": 1,
    "config": {}
  },
  {
    "id": "v_clearance_sale",
    "name": "Clearance Sale",
    "cost": 10,
    "requires": null,
    "gx": 3,
    "gy": 0,
    "config": {
      "extra": 25
    }
  },
  {
    "id": "v_liquidation",
    "name": "Liquidation",
    "cost": 10,
    "requires": "v_clearance_sale",
    "gx": 3,
    "gy": 1,
    "config": {
      "extra": 50
    }
  },
  {
    "id": "v_hone",
    "name": "Hone",
    "cost": 10,
    "requires": null,
    "gx": 4,
    "gy": 0,
    "config": {
      "extra": 2
    }
  },
  {
    "id": "v_glow_up",
    "name": "Glow Up",
    "cost": 10,
    "requires": "v_hone",
    "gx": 4,
    "gy": 1,
    "config": {
      "extra": 4
    }
  },
  {
    "id": "v_reroll_surplus",
    "name": "Reroll Surplus",
    "cost": 10,
    "requires": null,
    "gx": 0,
    "gy": 2,
    "config": {
      "extra": 2
    }
  },
  {
    "id": "v_reroll_glut",
    "name": "Reroll Glut",
    "cost": 10,
    "requires": "v_reroll_surplus",
    "gx": 0,
    "gy": 3,
    "config": {
      "extra": 2
    }
  },
  {
    "id": "v_crystal_ball",
    "name": "Crystal Ball",
    "cost": 10,
    "requires": null,
    "gx": 2,
    "gy": 2,
    "config": {
      "extra": 3
    }
  },
  {
    "id": "v_omen_globe",
    "name": "Omen Globe",
    "cost": 10,
    "requires": "v_crystal_ball",
    "gx": 2,
    "gy": 3,
    "config": {
      "extra": 4
    }
  },
  {
    "id": "v_telescope",
    "name": "Telescope",
    "cost": 10,
    "requires": null,
    "gx": 3,
    "gy": 2,
    "config": {
      "extra": 3
    }
  },
  {
    "id": "v_observatory",
    "name": "Observatory",
    "cost": 10,
    "requires": "v_telescope",
    "gx": 3,
    "gy": 3,
    "config": {
      "extra": 1.5
    }
  },
  {
    "id": "v_grabber",
    "name": "Grabber",
    "cost": 10,
    "requires": null,
    "gx": 5,
    "gy": 0,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "v_nacho_tong",
    "name": "Nacho Tong",
    "cost": 10,
    "requires": "v_grabber",
    "gx": 5,
    "gy": 1,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "v_wasteful",
    "name": "Wasteful",
    "cost": 10,
    "requires": null,
    "gx": 6,
    "gy": 0,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "v_recyclomancy",
    "name": "Recyclomancy",
    "cost": 10,
    "requires": "v_wasteful",
    "gx": 6,
    "gy": 1,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "v_tarot_merchant",
    "name": "Tarot Merchant",
    "cost": 10,
    "requires": null,
    "gx": 1,
    "gy": 0,
    "config": {
      "extra": "9.6/4",
      "extra_disp": 2
    }
  },
  {
    "id": "v_tarot_tycoon",
    "name": "Tarot Tycoon",
    "cost": 10,
    "requires": "v_tarot_merchant",
    "gx": 1,
    "gy": 1,
    "config": {
      "extra": "32/4",
      "extra_disp": 4
    }
  },
  {
    "id": "v_planet_merchant",
    "name": "Planet Merchant",
    "cost": 10,
    "requires": null,
    "gx": 2,
    "gy": 0,
    "config": {
      "extra": "9.6/4",
      "extra_disp": 2
    }
  },
  {
    "id": "v_planet_tycoon",
    "name": "Planet Tycoon",
    "cost": 10,
    "requires": "v_planet_merchant",
    "gx": 2,
    "gy": 1,
    "config": {
      "extra": "32/4",
      "extra_disp": 4
    }
  },
  {
    "id": "v_seed_money",
    "name": "Seed Money",
    "cost": 10,
    "requires": null,
    "gx": 1,
    "gy": 2,
    "config": {
      "extra": 50
    }
  },
  {
    "id": "v_money_tree",
    "name": "Money Tree",
    "cost": 10,
    "requires": "v_seed_money",
    "gx": 1,
    "gy": 3,
    "config": {
      "extra": 100
    }
  },
  {
    "id": "v_blank",
    "name": "Blank",
    "cost": 10,
    "requires": null,
    "gx": 7,
    "gy": 0,
    "config": {
      "extra": 5
    }
  },
  {
    "id": "v_antimatter",
    "name": "Antimatter",
    "cost": 10,
    "requires": "v_blank",
    "gx": 7,
    "gy": 1,
    "config": {
      "extra": 15
    }
  },
  {
    "id": "v_magic_trick",
    "name": "Magic Trick",
    "cost": 10,
    "requires": null,
    "gx": 4,
    "gy": 2,
    "config": {
      "extra": 4
    }
  },
  {
    "id": "v_illusion",
    "name": "Illusion",
    "cost": 10,
    "requires": "v_magic_trick",
    "gx": 4,
    "gy": 3,
    "config": {
      "extra": 4
    }
  },
  {
    "id": "v_hieroglyph",
    "name": "Hieroglyph",
    "cost": 10,
    "requires": null,
    "gx": 5,
    "gy": 2,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "v_petroglyph",
    "name": "Petroglyph",
    "cost": 10,
    "requires": "v_hieroglyph",
    "gx": 5,
    "gy": 3,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "v_directors_cut",
    "name": "Director's Cut",
    "cost": 10,
    "requires": null,
    "gx": 6,
    "gy": 2,
    "config": {
      "extra": 10
    }
  },
  {
    "id": "v_retcon",
    "name": "Retcon",
    "cost": 10,
    "requires": "v_directors_cut",
    "gx": 6,
    "gy": 3,
    "config": {
      "extra": 10
    }
  },
  {
    "id": "v_paint_brush",
    "name": "Paint Brush",
    "cost": 10,
    "requires": null,
    "gx": 7,
    "gy": 2,
    "config": {
      "extra": 1
    }
  },
  {
    "id": "v_palette",
    "name": "Palette",
    "cost": 10,
    "requires": "v_paint_brush",
    "gx": 7,
    "gy": 3,
    "config": {
      "extra": 1
    }
  }
];

/** @type {readonly BoosterDef[]} */
export const BOOSTER_DEFS = [
  {
    "id": "p_arcana_normal_1",
    "name": "Arcana Pack",
    "kind": "Arcana",
    "weight": 1.0,
    "cost": 4,
    "cards": 3,
    "choose": 1,
    "gx": 0,
    "gy": 0
  },
  {
    "id": "p_arcana_normal_2",
    "name": "Arcana Pack",
    "kind": "Arcana",
    "weight": 1.0,
    "cost": 4,
    "cards": 3,
    "choose": 1,
    "gx": 1,
    "gy": 0
  },
  {
    "id": "p_arcana_normal_3",
    "name": "Arcana Pack",
    "kind": "Arcana",
    "weight": 1.0,
    "cost": 4,
    "cards": 3,
    "choose": 1,
    "gx": 2,
    "gy": 0
  },
  {
    "id": "p_arcana_normal_4",
    "name": "Arcana Pack",
    "kind": "Arcana",
    "weight": 1.0,
    "cost": 4,
    "cards": 3,
    "choose": 1,
    "gx": 3,
    "gy": 0
  },
  {
    "id": "p_arcana_jumbo_1",
    "name": "Jumbo Arcana Pack",
    "kind": "Arcana",
    "weight": 1.0,
    "cost": 6,
    "cards": 5,
    "choose": 1,
    "gx": 0,
    "gy": 2
  },
  {
    "id": "p_arcana_jumbo_2",
    "name": "Jumbo Arcana Pack",
    "kind": "Arcana",
    "weight": 1.0,
    "cost": 6,
    "cards": 5,
    "choose": 1,
    "gx": 1,
    "gy": 2
  },
  {
    "id": "p_arcana_mega_1",
    "name": "Mega Arcana Pack",
    "kind": "Arcana",
    "weight": 0.25,
    "cost": 8,
    "cards": 5,
    "choose": 2,
    "gx": 2,
    "gy": 2
  },
  {
    "id": "p_arcana_mega_2",
    "name": "Mega Arcana Pack",
    "kind": "Arcana",
    "weight": 0.25,
    "cost": 8,
    "cards": 5,
    "choose": 2,
    "gx": 3,
    "gy": 2
  },
  {
    "id": "p_celestial_normal_1",
    "name": "Celestial Pack",
    "kind": "Celestial",
    "weight": 1.0,
    "cost": 4,
    "cards": 3,
    "choose": 1,
    "gx": 0,
    "gy": 1
  },
  {
    "id": "p_celestial_normal_2",
    "name": "Celestial Pack",
    "kind": "Celestial",
    "weight": 1.0,
    "cost": 4,
    "cards": 3,
    "choose": 1,
    "gx": 1,
    "gy": 1
  },
  {
    "id": "p_celestial_normal_3",
    "name": "Celestial Pack",
    "kind": "Celestial",
    "weight": 1.0,
    "cost": 4,
    "cards": 3,
    "choose": 1,
    "gx": 2,
    "gy": 1
  },
  {
    "id": "p_celestial_normal_4",
    "name": "Celestial Pack",
    "kind": "Celestial",
    "weight": 1.0,
    "cost": 4,
    "cards": 3,
    "choose": 1,
    "gx": 3,
    "gy": 1
  },
  {
    "id": "p_celestial_jumbo_1",
    "name": "Jumbo Celestial Pack",
    "kind": "Celestial",
    "weight": 1.0,
    "cost": 6,
    "cards": 5,
    "choose": 1,
    "gx": 0,
    "gy": 3
  },
  {
    "id": "p_celestial_jumbo_2",
    "name": "Jumbo Celestial Pack",
    "kind": "Celestial",
    "weight": 1.0,
    "cost": 6,
    "cards": 5,
    "choose": 1,
    "gx": 1,
    "gy": 3
  },
  {
    "id": "p_celestial_mega_1",
    "name": "Mega Celestial Pack",
    "kind": "Celestial",
    "weight": 0.25,
    "cost": 8,
    "cards": 5,
    "choose": 2,
    "gx": 2,
    "gy": 3
  },
  {
    "id": "p_celestial_mega_2",
    "name": "Mega Celestial Pack",
    "kind": "Celestial",
    "weight": 0.25,
    "cost": 8,
    "cards": 5,
    "choose": 2,
    "gx": 3,
    "gy": 3
  },
  {
    "id": "p_standard_normal_1",
    "name": "Standard Pack",
    "kind": "Standard",
    "weight": 1.0,
    "cost": 4,
    "cards": 3,
    "choose": 1,
    "gx": 0,
    "gy": 6
  },
  {
    "id": "p_standard_normal_2",
    "name": "Standard Pack",
    "kind": "Standard",
    "weight": 1.0,
    "cost": 4,
    "cards": 3,
    "choose": 1,
    "gx": 1,
    "gy": 6
  },
  {
    "id": "p_standard_normal_3",
    "name": "Standard Pack",
    "kind": "Standard",
    "weight": 1.0,
    "cost": 4,
    "cards": 3,
    "choose": 1,
    "gx": 2,
    "gy": 6
  },
  {
    "id": "p_standard_normal_4",
    "name": "Standard Pack",
    "kind": "Standard",
    "weight": 1.0,
    "cost": 4,
    "cards": 3,
    "choose": 1,
    "gx": 3,
    "gy": 6
  },
  {
    "id": "p_standard_jumbo_1",
    "name": "Jumbo Standard Pack",
    "kind": "Standard",
    "weight": 1.0,
    "cost": 6,
    "cards": 5,
    "choose": 1,
    "gx": 0,
    "gy": 7
  },
  {
    "id": "p_standard_jumbo_2",
    "name": "Jumbo Standard Pack",
    "kind": "Standard",
    "weight": 1.0,
    "cost": 6,
    "cards": 5,
    "choose": 1,
    "gx": 1,
    "gy": 7
  },
  {
    "id": "p_standard_mega_1",
    "name": "Mega Standard Pack",
    "kind": "Standard",
    "weight": 0.25,
    "cost": 8,
    "cards": 5,
    "choose": 2,
    "gx": 2,
    "gy": 7
  },
  {
    "id": "p_standard_mega_2",
    "name": "Mega Standard Pack",
    "kind": "Standard",
    "weight": 0.25,
    "cost": 8,
    "cards": 5,
    "choose": 2,
    "gx": 3,
    "gy": 7
  },
  {
    "id": "p_buffoon_normal_1",
    "name": "Buffoon Pack",
    "kind": "Buffoon",
    "weight": 0.6,
    "cost": 4,
    "cards": 2,
    "choose": 1,
    "gx": 0,
    "gy": 8
  },
  {
    "id": "p_buffoon_normal_2",
    "name": "Buffoon Pack",
    "kind": "Buffoon",
    "weight": 0.6,
    "cost": 4,
    "cards": 2,
    "choose": 1,
    "gx": 1,
    "gy": 8
  },
  {
    "id": "p_buffoon_jumbo_1",
    "name": "Jumbo Buffoon Pack",
    "kind": "Buffoon",
    "weight": 0.6,
    "cost": 6,
    "cards": 4,
    "choose": 1,
    "gx": 2,
    "gy": 8
  },
  {
    "id": "p_buffoon_mega_1",
    "name": "Mega Buffoon Pack",
    "kind": "Buffoon",
    "weight": 0.15,
    "cost": 8,
    "cards": 4,
    "choose": 2,
    "gx": 3,
    "gy": 8
  },
  {
    "id": "p_spectral_normal_1",
    "name": "Spectral Pack",
    "kind": "Spectral",
    "weight": 0.3,
    "cost": 4,
    "cards": 2,
    "choose": 1,
    "gx": 0,
    "gy": 4
  },
  {
    "id": "p_spectral_normal_2",
    "name": "Spectral Pack",
    "kind": "Spectral",
    "weight": 0.3,
    "cost": 4,
    "cards": 2,
    "choose": 1,
    "gx": 1,
    "gy": 4
  },
  {
    "id": "p_spectral_jumbo_1",
    "name": "Jumbo Spectral Pack",
    "kind": "Spectral",
    "weight": 0.3,
    "cost": 6,
    "cards": 4,
    "choose": 1,
    "gx": 2,
    "gy": 4
  },
  {
    "id": "p_spectral_mega_1",
    "name": "Mega Spectral Pack",
    "kind": "Spectral",
    "weight": 0.07,
    "cost": 8,
    "cards": 4,
    "choose": 2,
    "gx": 3,
    "gy": 4
  }
];

/** @type {readonly TagDef[]} */
export const TAG_DEFS = [
  {
    "id": "tag_uncommon",
    "name": "Uncommon Tag",
    "minAnte": 1,
    "requires": null,
    "gx": 0,
    "gy": 0
  },
  {
    "id": "tag_rare",
    "name": "Rare Tag",
    "minAnte": 1,
    "requires": "j_blueprint",
    "gx": 1,
    "gy": 0
  },
  {
    "id": "tag_negative",
    "name": "Negative Tag",
    "minAnte": 2,
    "requires": "e_negative",
    "gx": 2,
    "gy": 0
  },
  {
    "id": "tag_foil",
    "name": "Foil Tag",
    "minAnte": 1,
    "requires": "e_foil",
    "gx": 3,
    "gy": 0
  },
  {
    "id": "tag_holo",
    "name": "Holographic Tag",
    "minAnte": 1,
    "requires": "e_holo",
    "gx": 0,
    "gy": 1
  },
  {
    "id": "tag_polychrome",
    "name": "Polychrome Tag",
    "minAnte": 1,
    "requires": "e_polychrome",
    "gx": 1,
    "gy": 1
  },
  {
    "id": "tag_investment",
    "name": "Investment Tag",
    "minAnte": 1,
    "requires": null,
    "gx": 2,
    "gy": 1
  },
  {
    "id": "tag_voucher",
    "name": "Voucher Tag",
    "minAnte": 1,
    "requires": null,
    "gx": 3,
    "gy": 1
  },
  {
    "id": "tag_boss",
    "name": "Boss Tag",
    "minAnte": 1,
    "requires": null,
    "gx": 0,
    "gy": 2
  },
  {
    "id": "tag_standard",
    "name": "Standard Tag",
    "minAnte": 2,
    "requires": null,
    "gx": 1,
    "gy": 2
  },
  {
    "id": "tag_charm",
    "name": "Charm Tag",
    "minAnte": 1,
    "requires": null,
    "gx": 2,
    "gy": 2
  },
  {
    "id": "tag_meteor",
    "name": "Meteor Tag",
    "minAnte": 2,
    "requires": null,
    "gx": 3,
    "gy": 2
  },
  {
    "id": "tag_buffoon",
    "name": "Buffoon Tag",
    "minAnte": 2,
    "requires": null,
    "gx": 4,
    "gy": 2
  },
  {
    "id": "tag_handy",
    "name": "Handy Tag",
    "minAnte": 2,
    "requires": null,
    "gx": 1,
    "gy": 3
  },
  {
    "id": "tag_garbage",
    "name": "Garbage Tag",
    "minAnte": 2,
    "requires": null,
    "gx": 2,
    "gy": 3
  },
  {
    "id": "tag_ethereal",
    "name": "Ethereal Tag",
    "minAnte": 2,
    "requires": null,
    "gx": 3,
    "gy": 3
  },
  {
    "id": "tag_coupon",
    "name": "Coupon Tag",
    "minAnte": 1,
    "requires": null,
    "gx": 4,
    "gy": 0
  },
  {
    "id": "tag_double",
    "name": "Double Tag",
    "minAnte": 1,
    "requires": null,
    "gx": 5,
    "gy": 0
  },
  {
    "id": "tag_juggle",
    "name": "Juggle Tag",
    "minAnte": 1,
    "requires": null,
    "gx": 5,
    "gy": 1
  },
  {
    "id": "tag_d_six",
    "name": "D6 Tag",
    "minAnte": 1,
    "requires": null,
    "gx": 5,
    "gy": 3
  },
  {
    "id": "tag_top_up",
    "name": "Top-up Tag",
    "minAnte": 2,
    "requires": null,
    "gx": 4,
    "gy": 1
  },
  {
    "id": "tag_skip",
    "name": "Skip Tag",
    "minAnte": 1,
    "requires": null,
    "gx": 0,
    "gy": 3
  },
  {
    "id": "tag_orbital",
    "name": "Orbital Tag",
    "minAnte": 2,
    "requires": null,
    "gx": 5,
    "gy": 2
  },
  {
    "id": "tag_economy",
    "name": "Economy Tag",
    "minAnte": 1,
    "requires": null,
    "gx": 4,
    "gy": 3
  }
];

/** @type {readonly BlindDef[]} */
export const BLIND_DEFS = [
  {
    "id": "bl_small",
    "name": "Small Blind",
    "dollars": 3,
    "mult": 1.0,
    "bossMin": 0,
    "showdown": false,
    "isBoss": false,
    "debuff": null,
    "gx": 0,
    "gy": 0
  },
  {
    "id": "bl_big",
    "name": "Big Blind",
    "dollars": 4,
    "mult": 1.5,
    "bossMin": 0,
    "showdown": false,
    "isBoss": false,
    "debuff": null,
    "gx": 1,
    "gy": 0
  },
  {
    "id": "bl_ox",
    "name": "The Ox",
    "dollars": 5,
    "mult": 2.0,
    "bossMin": 6,
    "showdown": false,
    "isBoss": true,
    "debuff": null,
    "gx": 2,
    "gy": 0
  },
  {
    "id": "bl_hook",
    "name": "The Hook",
    "dollars": 5,
    "mult": 2.0,
    "bossMin": 1,
    "showdown": false,
    "isBoss": true,
    "debuff": null,
    "gx": 7,
    "gy": 0
  },
  {
    "id": "bl_mouth",
    "name": "The Mouth",
    "dollars": 5,
    "mult": 2.0,
    "bossMin": 2,
    "showdown": false,
    "isBoss": true,
    "debuff": null,
    "gx": 2,
    "gy": 2
  },
  {
    "id": "bl_fish",
    "name": "The Fish",
    "dollars": 5,
    "mult": 2.0,
    "bossMin": 2,
    "showdown": false,
    "isBoss": true,
    "debuff": null,
    "gx": 5,
    "gy": 0
  },
  {
    "id": "bl_club",
    "name": "The Club",
    "dollars": 5,
    "mult": 2.0,
    "bossMin": 1,
    "showdown": false,
    "isBoss": true,
    "debuff": {
      "suit": "Clubs"
    },
    "gx": 4,
    "gy": 0
  },
  {
    "id": "bl_manacle",
    "name": "The Manacle",
    "dollars": 5,
    "mult": 2.0,
    "bossMin": 1,
    "showdown": false,
    "isBoss": true,
    "debuff": null,
    "gx": 0,
    "gy": 1
  },
  {
    "id": "bl_tooth",
    "name": "The Tooth",
    "dollars": 5,
    "mult": 2.0,
    "bossMin": 3,
    "showdown": false,
    "isBoss": true,
    "debuff": null,
    "gx": 6,
    "gy": 2
  },
  {
    "id": "bl_wall",
    "name": "The Wall",
    "dollars": 5,
    "mult": 4.0,
    "bossMin": 2,
    "showdown": false,
    "isBoss": true,
    "debuff": null,
    "gx": 1,
    "gy": 1
  },
  {
    "id": "bl_house",
    "name": "The House",
    "dollars": 5,
    "mult": 2.0,
    "bossMin": 2,
    "showdown": false,
    "isBoss": true,
    "debuff": null,
    "gx": 3,
    "gy": 0
  },
  {
    "id": "bl_mark",
    "name": "The Mark",
    "dollars": 5,
    "mult": 2.0,
    "bossMin": 2,
    "showdown": false,
    "isBoss": true,
    "debuff": null,
    "gx": 7,
    "gy": 2
  },
  {
    "id": "bl_final_bell",
    "name": "Cerulean Bell",
    "dollars": 8,
    "mult": 2.0,
    "bossMin": 10,
    "showdown": true,
    "isBoss": true,
    "debuff": null,
    "gx": 2,
    "gy": 3
  },
  {
    "id": "bl_wheel",
    "name": "The Wheel",
    "dollars": 5,
    "mult": 2.0,
    "bossMin": 2,
    "showdown": false,
    "isBoss": true,
    "debuff": null,
    "gx": 2,
    "gy": 1
  },
  {
    "id": "bl_arm",
    "name": "The Arm",
    "dollars": 5,
    "mult": 2.0,
    "bossMin": 2,
    "showdown": false,
    "isBoss": true,
    "debuff": null,
    "gx": 3,
    "gy": 1
  },
  {
    "id": "bl_psychic",
    "name": "The Psychic",
    "dollars": 5,
    "mult": 2.0,
    "bossMin": 1,
    "showdown": false,
    "isBoss": true,
    "debuff": {
      "minCards": 5
    },
    "gx": 4,
    "gy": 1
  },
  {
    "id": "bl_goad",
    "name": "The Goad",
    "dollars": 5,
    "mult": 2.0,
    "bossMin": 1,
    "showdown": false,
    "isBoss": true,
    "debuff": {
      "suit": "Spades"
    },
    "gx": 5,
    "gy": 1
  },
  {
    "id": "bl_water",
    "name": "The Water",
    "dollars": 5,
    "mult": 2.0,
    "bossMin": 2,
    "showdown": false,
    "isBoss": true,
    "debuff": null,
    "gx": 6,
    "gy": 1
  },
  {
    "id": "bl_eye",
    "name": "The Eye",
    "dollars": 5,
    "mult": 2.0,
    "bossMin": 3,
    "showdown": false,
    "isBoss": true,
    "debuff": null,
    "gx": 1,
    "gy": 2
  },
  {
    "id": "bl_plant",
    "name": "The Plant",
    "dollars": 5,
    "mult": 2.0,
    "bossMin": 4,
    "showdown": false,
    "isBoss": true,
    "debuff": {
      "face": true
    },
    "gx": 3,
    "gy": 2
  },
  {
    "id": "bl_needle",
    "name": "The Needle",
    "dollars": 5,
    "mult": 1.0,
    "bossMin": 2,
    "showdown": false,
    "isBoss": true,
    "debuff": null,
    "gx": 4,
    "gy": 2
  },
  {
    "id": "bl_head",
    "name": "The Head",
    "dollars": 5,
    "mult": 2.0,
    "bossMin": 1,
    "showdown": false,
    "isBoss": true,
    "debuff": {
      "suit": "Hearts"
    },
    "gx": 5,
    "gy": 2
  },
  {
    "id": "bl_final_leaf",
    "name": "Verdant Leaf",
    "dollars": 8,
    "mult": 2.0,
    "bossMin": 10,
    "showdown": true,
    "isBoss": true,
    "debuff": null,
    "gx": 4,
    "gy": 3
  },
  {
    "id": "bl_final_vessel",
    "name": "Violet Vessel",
    "dollars": 8,
    "mult": 6.0,
    "bossMin": 10,
    "showdown": true,
    "isBoss": true,
    "debuff": null,
    "gx": 5,
    "gy": 3
  },
  {
    "id": "bl_window",
    "name": "The Window",
    "dollars": 5,
    "mult": 2.0,
    "bossMin": 1,
    "showdown": false,
    "isBoss": true,
    "debuff": {
      "suit": "Diamonds"
    },
    "gx": 6,
    "gy": 0
  },
  {
    "id": "bl_serpent",
    "name": "The Serpent",
    "dollars": 5,
    "mult": 2.0,
    "bossMin": 5,
    "showdown": false,
    "isBoss": true,
    "debuff": null,
    "gx": 7,
    "gy": 1
  },
  {
    "id": "bl_pillar",
    "name": "The Pillar",
    "dollars": 5,
    "mult": 2.0,
    "bossMin": 1,
    "showdown": false,
    "isBoss": true,
    "debuff": null,
    "gx": 0,
    "gy": 2
  },
  {
    "id": "bl_flint",
    "name": "The Flint",
    "dollars": 5,
    "mult": 2.0,
    "bossMin": 2,
    "showdown": false,
    "isBoss": true,
    "debuff": null,
    "gx": 0,
    "gy": 3
  },
  {
    "id": "bl_final_acorn",
    "name": "Amber Acorn",
    "dollars": 8,
    "mult": 2.0,
    "bossMin": 10,
    "showdown": true,
    "isBoss": true,
    "debuff": null,
    "gx": 3,
    "gy": 3
  },
  {
    "id": "bl_final_heart",
    "name": "Crimson Heart",
    "dollars": 8,
    "mult": 2.0,
    "bossMin": 10,
    "showdown": true,
    "isBoss": true,
    "debuff": null,
    "gx": 1,
    "gy": 3
  }
];

/** @type {readonly DeckDef[]} */
export const DECK_DEFS = [
  {
    "id": "b_red",
    "name": "Red Deck",
    "backGx": 0,
    "backGy": 0,
    "config": {
      "discards": 1
    }
  },
  {
    "id": "b_blue",
    "name": "Blue Deck",
    "backGx": 0,
    "backGy": 2,
    "config": {
      "hands": 1
    }
  },
  {
    "id": "b_yellow",
    "name": "Yellow Deck",
    "backGx": 1,
    "backGy": 2,
    "config": {
      "dollars": 10
    }
  },
  {
    "id": "b_green",
    "name": "Green Deck",
    "backGx": 2,
    "backGy": 2,
    "config": {
      "extra_hand_bonus": 2,
      "extra_discard_bonus": 1,
      "no_interest": true
    }
  },
  {
    "id": "b_black",
    "name": "Black Deck",
    "backGx": 3,
    "backGy": 2,
    "config": {
      "hands": -1,
      "joker_slot": 1
    }
  },
  {
    "id": "b_magic",
    "name": "Magic Deck",
    "backGx": 0,
    "backGy": 3,
    "config": {
      "voucher": "v_crystal_ball",
      "consumables": [
        "c_fool",
        "c_fool"
      ]
    }
  },
  {
    "id": "b_nebula",
    "name": "Nebula Deck",
    "backGx": 3,
    "backGy": 0,
    "config": {
      "voucher": "v_telescope",
      "consumable_slot": -1
    }
  },
  {
    "id": "b_ghost",
    "name": "Ghost Deck",
    "backGx": 6,
    "backGy": 2,
    "config": {
      "spectral_rate": 2,
      "consumables": [
        "c_hex"
      ]
    }
  },
  {
    "id": "b_abandoned",
    "name": "Abandoned Deck",
    "backGx": 3,
    "backGy": 3,
    "config": {
      "remove_faces": true
    }
  },
  {
    "id": "b_checkered",
    "name": "Checkered Deck",
    "backGx": 1,
    "backGy": 3,
    "config": {
      "checkered": true
    }
  },
  {
    "id": "b_zodiac",
    "name": "Zodiac Deck",
    "backGx": 3,
    "backGy": 4,
    "config": {
      "vouchers": [
        "v_tarot_merchant",
        "v_planet_merchant",
        "v_overstock_norm"
      ]
    }
  },
  {
    "id": "b_painted",
    "name": "Painted Deck",
    "backGx": 4,
    "backGy": 3,
    "config": {
      "hand_size": 2,
      "joker_slot": -1
    }
  },
  {
    "id": "b_anaglyph",
    "name": "Anaglyph Deck",
    "backGx": 2,
    "backGy": 4,
    "config": {
      "anaglyph": true
    }
  },
  {
    "id": "b_plasma",
    "name": "Plasma Deck",
    "backGx": 4,
    "backGy": 2,
    "config": {
      "ante_scaling": 2,
      "plasma": true
    }
  },
  {
    "id": "b_erratic",
    "name": "Erratic Deck",
    "backGx": 2,
    "backGy": 3,
    "config": {
      "randomize_rank_suit": true
    }
  }
];

/** @type {readonly StakeDef[]} */
export const STAKE_DEFS = [
  {
    "id": "stake_white",
    "level": 1,
    "name": "White Stake",
    "chipGx": 0,
    "chipGy": 0
  },
  {
    "id": "stake_red",
    "level": 2,
    "name": "Red Stake",
    "chipGx": 1,
    "chipGy": 0
  },
  {
    "id": "stake_green",
    "level": 3,
    "name": "Green Stake",
    "chipGx": 2,
    "chipGy": 0
  },
  {
    "id": "stake_black",
    "level": 4,
    "name": "Black Stake",
    "chipGx": 4,
    "chipGy": 0
  },
  {
    "id": "stake_blue",
    "level": 5,
    "name": "Blue Stake",
    "chipGx": 3,
    "chipGy": 0
  },
  {
    "id": "stake_purple",
    "level": 6,
    "name": "Purple Stake",
    "chipGx": 0,
    "chipGy": 1
  },
  {
    "id": "stake_orange",
    "level": 7,
    "name": "Orange Stake",
    "chipGx": 1,
    "chipGy": 1
  },
  {
    "id": "stake_gold",
    "level": 8,
    "name": "Gold Stake",
    "chipGx": 2,
    "chipGy": 1
  }
];

/** @type {Record<string, JokerDef>} */
export const JOKER_BY_ID = Object.create(null);
for (let i = 0; i < JOKER_DEFS.length; i++) JOKER_BY_ID[JOKER_DEFS[i].id] = JOKER_DEFS[i];

/** @type {Record<string, ConsumableDef>} */
export const CONSUMABLE_BY_ID = Object.create(null);
for (let i = 0; i < TAROT_DEFS.length; i++) CONSUMABLE_BY_ID[TAROT_DEFS[i].id] = TAROT_DEFS[i];
for (let i = 0; i < PLANET_DEFS.length; i++) CONSUMABLE_BY_ID[PLANET_DEFS[i].id] = PLANET_DEFS[i];
for (let i = 0; i < SPECTRAL_DEFS.length; i++) CONSUMABLE_BY_ID[SPECTRAL_DEFS[i].id] = SPECTRAL_DEFS[i];

/** @type {Record<string, VoucherDef>} */
export const VOUCHER_BY_ID = Object.create(null);
for (let i = 0; i < VOUCHER_DEFS.length; i++) VOUCHER_BY_ID[VOUCHER_DEFS[i].id] = VOUCHER_DEFS[i];

/** @type {Record<string, BoosterDef>} */
export const BOOSTER_BY_ID = Object.create(null);
for (let i = 0; i < BOOSTER_DEFS.length; i++) BOOSTER_BY_ID[BOOSTER_DEFS[i].id] = BOOSTER_DEFS[i];

/** @type {Record<string, TagDef>} */
export const TAG_BY_ID = Object.create(null);
for (let i = 0; i < TAG_DEFS.length; i++) TAG_BY_ID[TAG_DEFS[i].id] = TAG_DEFS[i];

/** @type {Record<string, BlindDef>} */
export const BLIND_BY_ID = Object.create(null);
for (let i = 0; i < BLIND_DEFS.length; i++) BLIND_BY_ID[BLIND_DEFS[i].id] = BLIND_DEFS[i];

/** @type {Record<string, DeckDef>} */
export const DECK_BY_ID = Object.create(null);
for (let i = 0; i < DECK_DEFS.length; i++) DECK_BY_ID[DECK_DEFS[i].id] = DECK_DEFS[i];
DECK_BY_ID["b_challenge"] = { id: "b_challenge", name: "Challenge Deck", backGx: 0, backGy: 4, config: {} };
