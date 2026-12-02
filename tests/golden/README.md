# Golden Parity Fixtures

Frozen, versioned parity test vectors generated from the `sim/core` Rust reference engine via [`tools/reference_dump`](../../tools/reference_dump/Cargo.toml).

## Files

| Fixture | Contents | Test Consumer |
|---|---|---|
| `rng.json` | `pseudohash` vectors, `LuaRandom` sequences, and `RngState` stream draws | [`tests/rng.test.mjs`](../rng.test.mjs) |
| `scoring.json` | Poker hand evaluation cases and `evaluate_play` scoring breakdown | [`tests/scoring_and_jokers.test.mjs`](../scoring_and_jokers.test.mjs) |
| `shop_rolls.json` | Shop slot batches and Buffoon pack joker/sticker rolls across White, Black, Orange, and Gold stakes | [`tests/shop_and_pools.test.mjs`](../shop_and_pools.test.mjs) |
| `start_states.json` | Starting state vectors (dollars, hands, discards, vouchers, tags, boss, blind requirements, and initial deck cards) for all 120 deck x stake combinations | [`tests/start_state.test.mjs`](../start_state.test.mjs) |
| `replays/*.replay.json` | 28 recorded live-game replay logs (v1 format: actions, hidden picks, SHA-256 hashes, live checkpoints) | [`tests/replay_lockstep.test.mjs`](../replay_lockstep.test.mjs) |

## Provenance & BYOG Compliance

- These fixtures are treated as frozen, versioned test data rather than build artifacts.
- `replays/*.replay.json` holds 28 live-game traces (23 Windows, 5 macOS) converted from Phase 0 live bundles. `windows_PKVP92G4_067.replay.json` documents a known Steamodded vs vanilla Flint halving divergence (`source.unmatched_live`).
- In accordance with the Bring Your Own Game (BYOG) policy in [`AGENTS.md`](../../AGENTS.md), they contain only derived numeric values, hashes, RNG streams, card ranks/suits/modifiers, and item keys—no copyrighted Balatro localization prose, textures, fonts, or audio assets.

## Regeneration

Regenerating these files is only needed if the reference engine itself changes, and requires building inside the full reference workspace where `../../../sim/core` exists:

```sh
cargo run --manifest-path tools/reference_dump/Cargo.toml
```
