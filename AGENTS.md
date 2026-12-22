# Balatro-PS2 Agent & Contributor Rules

This is an independent public fork of [BruxinCore/Balatro-PS2](https://github.com/BruxinCore/Balatro-PS2), maintained at `devin-thomas/Balatro-PS2`.

## 1. Architecture & Non-Negotiables
- **Bring Your Own Game (BYOG):** Never commit copyrighted Balatro assets, extracted `.ogg`/`.wav`/`.adp` audio, textures, fonts, `Balatro.exe`, `Balatro.love`, `balatro_data.js`, `Balatro_PS2.iso`, `build/`, or retail Sony PS2 boot logos (`ntsc-u.raw`) into the repository.
- **Public Fork Hygiene:** Only public Uppercut Labs packages ([kits.uppercut-labs.com](https://kits.uppercut-labs.com)) may be depended upon or mentioned in code, docs, or commit messages. Never reference private kit repositories, private packages, or personal workstation paths.
- **Runtime:** PlayStation 2 MIPS R5900 code runs inside AthenaEnv QuickJS (`runtime/athena.elf`, booted as `BLTR_001.00` per `runtime/SYSTEM.CNF`). `src/main.js` is the generated single-file QuickJS bundle built by `node scripts/bundle.mjs` — edit `src/entry.js`, `src/engine/*.js`, or `src/ui/*.js` and re-bundle.
- **English-Only & Real-CRT Display:** UI, data extraction, docs, and tools are English-only. Fake CRT scanline shaders/overlays are intentionally removed for native CRT displays.

## 2. Uppercut Labs Public Kits Used
Check `kits.uppercut-labs.com/llms-full.txt` before hand-rolling shared utilities:
- Python (`requirements.txt`): `uppercut-iso9660`, `uppercut-ps2-disc-logo`, `uppercut-subprocess-runner`, `uppercut-pixel-art-sheets`, `uppercut-contact-sheet`, `uppercut-pcsx2-pine`, `uppercut-windows-window-capture`, `uppercut-scratch-runs`.
- JavaScript (`package.json`): `@uppercut-labs/static-file-server`, `@uppercut-labs/browser-qa-harness`, `@uppercut-labs/emulator-session`.

## 3. Code Style & Automated Gates
Run all checks before committing:
- **Checked JavaScript (`JS001–JS029`):**
  - `npm run check` (`bundle:check` + `format:check` + `tsc --noEmit` + `eslint . --max-warnings 0` + `node --test tests/*.test.mjs`).
  - Use explicit JSDoc `@typedef` / `@param` / `@returns` / `@type` contracts (`tsconfig.json` `checkJs: true`, `strict: true`).
  - Keep `prefer-const` off: use `const` when the exposed graph is intended immutable, and `let` for deliberate local mutation.
  - Exhaustive union switches end with `assertNever(value)` (`JS007`).
  - No unrequested emoji in website or app UI (`JS029` / `TS:D026`); use plain text and established SVG/card icons.
  - QuickJS compatibility in `src/`: avoid `BigInt`, keep `items_data.js` large-table literals wrappable via `bundle.mjs`, avoid per-frame allocations inside PS2 render loops.
- **Typed Python (`PY001–PY035`):**
  - `py -m ruff check tools tests/python`, `py -m ruff format --check tools tests/python`, `py -m mypy tools tests/python`, `py -m pytest tests/python`.
  - Annotate all parameters and returns (`-> None`), use `Final`, frozen dataclasses, `pathlib.Path`, `subprocess` argument sequences, and UTF-8 / LF line endings.
- **Fixed-Width C Style (for any future native PS2SDK / `.c` / `.h` additions):**
  - Follow `uppercut-c-style` rules: use the smallest exact-width alias (`u8`, `u16`, `u32`, `u64`, `i8`, `i16`, `i32`, `i64`) from `game-kit` `console-int-types` (`console_int_types.h` with `CONSOLE_INT_TYPES_FROM_SDK`), `char` only for text, `size_t` only for host and SDK sizes.
  - Attach pointer stars to the type (`const u8* bytes`, never `u8 *bytes`).
  - Use `u8` for `for` loops up to 256 with an explicit exit check before wrapping.
  - Configure `[tool.uppercut-c-style]` in `pyproject.toml` and run `uppercut-c-style` whenever `.c` or `.h` files are introduced.
