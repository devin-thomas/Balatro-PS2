use balatro_core::blinds::{get_blind_amount_at, BL_BIG, BL_SMALL};
use balatro_core::cards::{Card, Edition, Enhancement, HandType, Rank, Seal, Suit};
use balatro_core::decks::DeckKind;
use balatro_core::handeval::{evaluate_poker_hand, EvalMods};
use balatro_core::items::JokerId;
use balatro_core::jokers::{EngineHooks, JokerEnv, JokerState};
use balatro_core::rng::{pseudohash, LuaRandom, RngState};
use balatro_core::run::Run;
use balatro_core::scoring::{evaluate_play, HandsTable, ScoreContext};
use balatro_core::shop::{OwnedJoker, ShopItemKind};
use balatro_core::stakes::Stake;
use serde_json::{json, Value};

fn suit_str(s: Suit) -> &'static str {
    match s {
        Suit::Spades => "Spades",
        Suit::Hearts => "Hearts",
        Suit::Clubs => "Clubs",
        Suit::Diamonds => "Diamonds",
    }
}

fn enh_str(e: Enhancement) -> Option<&'static str> {
    match e {
        Enhancement::None => None,
        Enhancement::Bonus => Some("m_bonus"),
        Enhancement::Mult => Some("m_mult"),
        Enhancement::Wild => Some("m_wild"),
        Enhancement::Glass => Some("m_glass"),
        Enhancement::Steel => Some("m_steel"),
        Enhancement::Stone => Some("m_stone"),
        Enhancement::Gold => Some("m_gold"),
        Enhancement::Lucky => Some("m_lucky"),
    }
}

fn ed_str(e: Edition) -> Option<&'static str> {
    match e {
        Edition::None => None,
        Edition::Foil => Some("foil"),
        Edition::Holo => Some("holo"),
        Edition::Polychrome => Some("polychrome"),
        Edition::Negative => Some("negative"),
    }
}

fn seal_str(s: Seal) -> Option<&'static str> {
    match s {
        Seal::None => None,
        Seal::Gold => Some("Gold"),
        Seal::Red => Some("Red"),
        Seal::Blue => Some("Blue"),
        Seal::Purple => Some("Purple"),
    }
}

fn card_json(c: &Card) -> Value {
    json!({
        "rank": c.rank.id(),
        "suit": suit_str(c.suit),
        "orig_suit": c.orig_suit.map(suit_str),
        "enhancement": enh_str(c.enhancement),
        "edition": ed_str(c.edition),
        "seal": seal_str(c.seal),
        "sort_id": c.sort_id,
    })
}

fn hand_type_str(ht: HandType) -> &'static str {
    match ht {
        HandType::FlushFive => "Flush Five",
        HandType::FlushHouse => "Flush House",
        HandType::FiveOfAKind => "Five of a Kind",
        HandType::StraightFlush => "Straight Flush",
        HandType::FourOfAKind => "Four of a Kind",
        HandType::FullHouse => "Full House",
        HandType::Flush => "Flush",
        HandType::Straight => "Straight",
        HandType::ThreeOfAKind => "Three of a Kind",
        HandType::TwoPair => "Two Pair",
        HandType::Pair => "Pair",
        HandType::HighCard => "High Card",
    }
}

fn dump_rng() -> Value {
    let hash_inputs = ["", "A", "ABC", "12345678", "TUTORIAL", "JOKER", "boss1234", "etperpoll1"];
    let hashes: Vec<Value> = hash_inputs
        .iter()
        .map(|s| {
            let h = pseudohash(s);
            json!({ "input": s, "hash": if h.is_nan() { Value::Null } else { json!(h) } })
        })
        .collect();

    let seeds = ["12345678", "BXIYWRME", "D5SDPMX7"];
    let mut streams = Vec::new();
    for seed in seeds {
        let mut rng = RngState::new(seed);
        let mut vals = Vec::new();
        for key in ["boss", "Voucher1", "Tag1", "Tag1", "shuffle", "etperpoll1", "edisho1"] {
            let ps = rng.pseudoseed(key);
            let r = LuaRandom::seeded(ps).random();
            let rr = LuaRandom::seeded(ps).random_range(1, 100);
            vals.push(json!({ "key": key, "pseudoseed": ps, "random": r, "range_1_100": rr }));
        }
        streams.push(json!({ "seed": seed, "draws": vals }));
    }

    let mut lr_draws = Vec::new();
    for d in [0.0, 0.5, 0.1234567890123, 0.9999999999] {
        let mut lr = LuaRandom::seeded(d);
        let seq: Vec<f64> = (0..5).map(|_| lr.random()).collect();
        lr_draws.push(json!({ "seed": d, "seq": seq }));
    }

    json!({
        "hashes": hashes,
        "streams": streams,
        "lua_random": lr_draws,
    })
}

fn dump_start_states() -> Value {
    let seed = "D5SDPMX7";
    let mut rows = Vec::new();
    for deck in DeckKind::ALL {
        for stake in Stake::ALL {
            let run = Run::new_with_stake(seed, deck, stake);
            let tags = run.blind_tags();
            let mods = run.stake_modifiers();
            let rates = run.shop_rates();
            let blind_amounts: Vec<f64> = (1..=10)
                .map(|a| get_blind_amount_at(a, mods.scaling))
                .collect();
            rows.push(json!({
                "seed": seed,
                "deck": deck.key(),
                "stake": stake.api_name(),
                "stake_level": stake.level(),
                "dollars": run.dollars(),
                "hands_left": run.hands_left(),
                "discards_left": run.discards_left(),
                "hand_size": run.hand_size(),
                "joker_slots": run.joker_slots(),
                "consumable_slots": run.consumable_slots(),
                "starting_deck_size": run.starting_deck_size(),
                "no_interest": run.no_interest(),
                "money_per_hand_discard": [run.money_per_hand_discard().0, run.money_per_hand_discard().1],
                "ante_scaling": run.ante_scaling(),
                "shop_joker_max": run.shop_joker_max(),
                "shop_rates": [rates.0, rates.1, rates.2, rates.3, rates.4],
                "used_vouchers": run.used_vouchers().iter().copied().collect::<Vec<_>>(),
                "consumables": run.consumables().iter().map(|c| c.key).collect::<Vec<_>>(),
                "current_voucher": run.current_voucher(),
                "blind_tags": [tags.0, tags.1],
                "boss": run.boss_choice(),
                "small_reward": run.blind_reward(&BL_SMALL),
                "big_reward": run.blind_reward(&BL_BIG),
                "small_req_a1": run.blind_requirement(&BL_SMALL, 1),
                "big_req_a1": run.blind_requirement(&BL_BIG, 1),
                "blind_amounts_1_10": blind_amounts,
                "deck_cards": run.deck_cards().iter().map(card_json).collect::<Vec<_>>(),
            }));
        }
    }
    json!(rows)
}

fn shop_item_json(item: &ShopItemKind) -> Value {
    match item {
        ShopItemKind::Joker(j) => json!({
            "kind": "Joker",
            "key": j.id.key(),
            "edition": ed_str(j.edition),
            "eternal": j.eternal,
            "perish_tally": j.perish_tally,
            "rental": j.rental,
        }),
        ShopItemKind::Consumable(c) => json!({
            "kind": "Consumable",
            "key": c.key,
        }),
        ShopItemKind::PlayingCard(c) => json!({
            "kind": "PlayingCard",
            "card": card_json(c),
        }),
    }
}

fn dump_shop_rolls() -> Value {
    let mut out = Vec::new();
    for stake in [Stake::White, Stake::Black, Stake::Orange, Stake::Gold] {
        let mut run = Run::new_with_stake("BXIYWRME", DeckKind::Red, stake);
        run.debug_set_ante(3);
        let mut prev = Vec::new();
        let mut batches = Vec::new();
        for _ in 0..8 {
            let batch = run.debug_shop_slots(2, &prev);
            batches.push(batch.iter().map(|it| shop_item_json(&it.kind)).collect::<Vec<_>>());
            prev = batch;
        }
        let pack_jokers = run.debug_pack_jokers(3);
        out.push(json!({
            "stake": stake.api_name(),
            "batches": batches,
            "pack_jokers": pack_jokers.iter().map(|j| json!({
                "key": j.id.key(),
                "edition": ed_str(j.edition),
                "eternal": j.eternal,
                "perish_tally": j.perish_tally,
                "rental": j.rental,
            })).collect::<Vec<_>>(),
        }));
    }
    json!(out)
}

fn dump_scoring() -> Value {
    let mut cases = Vec::new();

    // Hand evaluation cases
    let c = |r: u8, s: Suit, enh: Enhancement| {
        let mut card = Card::new(Rank(r), s, 1);
        card.enhancement = enh;
        card
    };

    let eval_cases: Vec<(&str, Vec<Card>, EvalMods)> = vec![
        ("high_card", vec![c(14, Suit::Spades, Enhancement::None), c(9, Suit::Hearts, Enhancement::None)], EvalMods::default()),
        ("pair_with_stone", vec![c(7, Suit::Spades, Enhancement::None), c(7, Suit::Hearts, Enhancement::None), c(14, Suit::Clubs, Enhancement::Stone)], EvalMods::default()),
        ("four_fingers_flush", vec![c(2, Suit::Hearts, Enhancement::None), c(5, Suit::Hearts, Enhancement::None), c(9, Suit::Hearts, Enhancement::None), c(13, Suit::Hearts, Enhancement::None), c(4, Suit::Spades, Enhancement::None)], EvalMods { four_fingers: true, shortcut: false, smeared: false }),
        ("shortcut_straight", vec![c(2, Suit::Spades, Enhancement::None), c(4, Suit::Hearts, Enhancement::None), c(6, Suit::Clubs, Enhancement::None), c(7, Suit::Diamonds, Enhancement::None), c(9, Suit::Spades, Enhancement::None)], EvalMods { four_fingers: false, shortcut: true, smeared: false }),
        ("smeared_flush", vec![c(2, Suit::Hearts, Enhancement::None), c(5, Suit::Diamonds, Enhancement::None), c(8, Suit::Hearts, Enhancement::None), c(10, Suit::Diamonds, Enhancement::None), c(14, Suit::Hearts, Enhancement::None)], EvalMods { four_fingers: false, shortcut: false, smeared: true }),
        ("five_of_a_kind", vec![c(14, Suit::Spades, Enhancement::None), c(14, Suit::Hearts, Enhancement::None), c(14, Suit::Clubs, Enhancement::None), c(14, Suit::Diamonds, Enhancement::None), c(14, Suit::Spades, Enhancement::Wild)], EvalMods::default()),
        ("flush_house", vec![c(13, Suit::Hearts, Enhancement::None), c(13, Suit::Hearts, Enhancement::None), c(13, Suit::Hearts, Enhancement::None), c(9, Suit::Hearts, Enhancement::None), c(9, Suit::Hearts, Enhancement::None)], EvalMods::default()),
        ("flush_five", vec![c(10, Suit::Diamonds, Enhancement::None), c(10, Suit::Diamonds, Enhancement::None), c(10, Suit::Diamonds, Enhancement::None), c(10, Suit::Diamonds, Enhancement::None), c(10, Suit::Diamonds, Enhancement::None)], EvalMods::default()),
    ];

    let mut eval_out = Vec::new();
    for (name, hand, mods) in eval_cases {
        let res = evaluate_poker_hand(&hand, &mods);
        let top = res.top.map(hand_type_str);
        let scoring = res.top.map(|ht| res.get(ht).first().cloned().unwrap_or_default()).unwrap_or_default();
        eval_out.push(json!({ "name": name, "top": top, "scoring": scoring }));
    }

    // Score calculation cases via evaluate_play
    {
        let mut rng = RngState::new("SCORE001");
        let mut hands = HandsTable::new();
        let mut dollars = 25i64;
        let mut jokers = vec![
            OwnedJoker {
                id: JokerId::Joker,
                edition: Edition::None,
                sort_id: 1,
                extra_value: 0,
                debuffed: false,
                flipped: false,
                eternal: false,
                perish_tally: None,
                rental: false,
                hands_at_create: 0,
                state: JokerState::initial(JokerId::Joker),
            },
            OwnedJoker {
                id: JokerId::Bull,
                edition: Edition::Foil,
                sort_id: 2,
                extra_value: 0,
                debuffed: false,
                flipped: false,
                eternal: false,
                perish_tally: None,
                rental: false,
                hands_at_create: 0,
                state: JokerState::initial(JokerId::Bull),
            },
        ];
        let mut play = vec![
            c(14, Suit::Spades, Enhancement::Bonus),
            c(14, Suit::Hearts, Enhancement::Mult),
        ];
        play[0].edition = Edition::Holo;
        let mut steel_held = c(13, Suit::Clubs, Enhancement::Steel);
        steel_held.seal = Seal::Red;
        let mut held = vec![steel_held];

        let joker_env = JokerEnv {
            ante: 1,
            hands_left: 3,
            discards_left: 2,
            deck_len: 40,
            playing_cards_len: 52,
            joker_slots: 5,
            dollars,
            steel_tally: 1,
            driver_tally: 3,
            ..JokerEnv::default()
        };
        let mut hooks = EngineHooks::new(&mut jokers, joker_env);
        let mut ctx = ScoreContext {
            hands: &mut hands,
            rng: &mut rng,
            blind: None,
            most_played: HandType::HighCard,
            dollars: &mut dollars,
            mods: EvalMods::default(),
            prob_normal: 1.0,
            balance: false,
        };
        let pr = evaluate_play(&mut ctx, &mut play, &mut held, &mut hooks);
        cases.push(json!({
            "name": "joker_bull_steel_redseal_holo",
            "hand": hand_type_str(pr.hand_type),
            "chips": pr.chips,
            "mult": pr.mult,
            "score": pr.score,
            "dollars_after": dollars,
        }));
    }

    json!({
        "handeval": eval_out,
        "play_cases": cases,
    })
}

fn main() {
    let cmd = std::env::args().nth(1).unwrap_or_else(|| "rng".to_string());
    let val = match cmd.as_str() {
        "rng" => dump_rng(),
        "start-states" => dump_start_states(),
        "shop-rolls" => dump_shop_rolls(),
        "scoring" => dump_scoring(),
        other => panic!("unknown subcommand: {other}"),
    };
    println!("{}", serde_json::to_string_pretty(&val).unwrap());
}
