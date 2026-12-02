# Balatro PS2

An English-first PlayStation 2 reimplementation of **Balatro**, built on top of the [AthenaEnv](https://github.com/DanielSant0s/AthenaEnv) runtime for the Emotion Engine (MIPS R5900), Graphics Synthesizer (GS), and SPU2 hardware.

This repository is an actively maintained fork of [BruxinCore/Balatro-PS2](https://github.com/BruxinCore/Balatro-PS2), modernized with:
- Real **PS2 Memory Card** saves (`mc0:/BALATRO/save.json`) with 3 profiles, vanilla locks, Completionist+ (`0–120`) and Completionist++ (`0–1200`) stake tracking & stickers, and all **20 Challenge Runs**.
- **8-bit paletted `GS_PSM_T8` texture atlases** (`2.22 MB` total VRAM) and texture-batched Shop/Pack drawing to eliminate GS VRAM eviction flicker.
- Standard PS2 boot serial (`BLTR_001.00`), optional PS2 disc logo injection via [`uppercut-ps2-disc-logo`](https://kits.uppercut-labs.com/game-kit/), single-ELF disc layout (saving `5.46 MB` per ISO), and verified **High Contrast** mode, crisp `36x48` seals/enhancements, editions, stickers, and a 3-column Per-Rank (`A..2`) View Deck.
- **English-only** codebase with native **real-CRT** output (fake scanline filters removed).
- Public [Uppercut Labs Kits](https://kits.uppercut-labs.com) tooling across ISO verification (`uppercut-iso9660`), safe subprocess orchestration (`uppercut-subprocess-runner`), indexed pixel sheets (`uppercut-pixel-art-sheets`), scratch runs (`uppercut-scratch-runs`), PCSX2 probing (`uppercut-pcsx2-pine`), static serving (`@uppercut-labs/static-file-server`), and browser QA (`@uppercut-labs/browser-qa-harness`).

> **Legal Notice (Bring Your Own Game):**
> This repository contains **zero** copyrighted assets, textures, audio files, fonts, Sony boot logos, or proprietary Lua source code from *Balatro*. To generate a bootable `Balatro_PS2.iso` disc image, you must supply your own legal PC copy of *Balatro* (`Balatro.exe` / `Balatro.love`). This project is non-commercial and is not affiliated with LocalThunk or Playstack.

---

## Web ISO Builder (No Python or FFmpeg Required)

Generate your bootable **`Balatro_PS2.iso`** directly in your browser — 100% locally on your device, with zero server uploads:

1. Serve the repository root locally (`npm run serve:web`) or open the published GitHub Pages site.
2. Drag and drop your legal **`Balatro.exe`** from Steam (`C:\Program Files (x86)\Steam\steamapps\common\Balatro\Balatro.exe`) or `Balatro.love`.
3. Your browser extracts the LÖVE archive in memory, builds 8-bit paletted `GS_PSM_T8` texture atlases via Canvas, encodes `.ogg` audio into PlayStation 2 SPU2 ADPCM (`.adp`) via WebAudio, and downloads a bootable **`Balatro_PS2.iso`** ready for **PCSX2** (`BLTR-00100`) or **Open PS2 Loader (OPL)** on hardware.

---

## Technical Overview

- **Target Resolution & Output:** `640x448` NTSC at 60 FPS for real CRT monitors/TVs and PCSX2.
- **GS VRAM Packing (`2.22 MB` total):** All 15 generated atlases use 8-bit indexed `GS_PSM_T8` PNGs with preserved Glass alpha (`36x48` card enhancements/seals/editions, `15x10` Jokers sheet, `256x256` baked `background.fs` swirl texture).
- **SPU2 Audio:** Encodes `.ogg` SFX and music tracks to 4-bit SPU2 ADPCM (`.adp`) with hardware loop flags.
- **Complete Progression & Gameplay:** 150 Jokers, 22 Tarots, 12 Planets, 18 Spectrals, 32 Vouchers, 15 Decks, 8 Stakes, 20 Challenges, 30 Blinds, Enhancements, Editions, Seals, and Stickers.

---

## Controls (DualShock 2)

| Button | Gameplay (Hand / Table) | Top Trays (`Jokers` / `Consumables`) | Shop |
| :--- | :--- | :--- | :--- |
| **D-Pad / Left Stick** | Navigate hand cards | Navigate Jokers / Consumables | 2D Shop navigation |
| **Cross (`X`)** | Select / Deselect card | Use Consumable (`R1` on Table) | Buy item / Redeem Voucher / Open Pack |
| **Square** | Play selected hand | - | Reroll Shop (`$5`) |
| **Triangle** | Discard selected cards (animated) | - | Advance to Next Round |
| **Circle (`O`)** | Clear selection | Return to Hand | Return to Shelf |
| **L1 / R1** | Sort by Rank (`L1`) / Suit (`R1`) | Sell (`L1`) / Use (`R1`) | Buy & Use (`L1` on Shop consumable) |
| **L2** | Toggle card reorder mode | Toggle Joker reorder mode | Toggle Joker reorder mode |
| **R2** | View Deck (`Ranks A..2`, `Remaining` / `Full Deck`) | View Deck | View Deck |
| **Select** | Run Info (Poker Hands, Blinds, Vouchers, Stakes) | Run Info | Run Info |
| **Start** | Pause Menu (Speed, High Contrast, Stickers, Audio) | Pause Menu | Pause Menu |

---

## Local CLI Build (Python + FFmpeg)

```bash
pip install -r requirements.txt
python tools/build_iso.py "/path/to/Steam/steamapps/common/Balatro/Balatro.exe"
```

Optional retail PS2 disc logo injection on hardware discs you build locally (never committed):

```bash
python tools/build_iso.py --inject-logo --logo-path /path/to/ntsc-u.raw "/path/to/Balatro.exe"
```

On Windows, you can also run **`Build_Balatro_PS2.bat`**.

---

## Development & Verification

```bash
npm install
pip install -r requirements.txt

npm run bundle          # Bundle src/ modular ESM -> src/main.js
npm run check           # Prettier + tsc checkJs + ESLint + Node tests
npm run test:web        # Headless Chromium audit via @uppercut-labs/browser-qa-harness

python -m ruff check tools tests/python
python -m mypy tools tests/python
python -m pytest tests/python
```

---

## Repository Structure

```text
Balatro-PS2/
├── index.html                  # Zero-setup Web ISO Builder UI
├── web/                        # WebGL background, Canvas T8 atlas builder, ISO-9660 writer
├── src/
│   ├── entry.js                # AthenaEnv boot loop, MC0/MC1 save restore, input stepping
│   ├── engine/                 # Pure JS simulation (RNG, cards, handeval, scoring, jokers, shop, challenges, profile)
│   ├── ui/                     # GS renderer, menus, screens, modals, animations
│   └── main.js                 # Generated single-file QuickJS bundle (built by scripts/bundle.mjs)
├── scripts/
│   ├── bundle.mjs              # Modular ESM -> QuickJS single-file bundler
│   └── serve-web.mjs           # Local static server (@uppercut-labs/static-file-server)
├── tools/
│   ├── build_iso.py            # Offline Python BYOG builder + uppercut-iso9660/disc-logo/pixel-art-sheets
│   └── qa_pcsx2.py             # PCSX2 PINE/contact-sheet helper (uppercut-pcsx2-pine, uppercut-contact-sheet)
├── runtime/
│   ├── SYSTEM.CNF              # PS2 boot descriptor (BOOT2 = cdrom0:\BLTR_001.00;1)
│   ├── athena.elf              # AthenaEnv PS2 MIPS R5900 runtime binary (MIT)
│   ├── athena.ini              # Runtime boot configuration
│   └── pads_sheet.png          # DualShock 2 button glyph atlas
└── tests/
    ├── *.test.mjs              # Engine, combination, UI smoke & web QA tests (node:test)
    └── python/                 # Builder, ISO parity & disc logo tests (pytest)
```

---

## Credits & Acknowledgments

- **Balatro** - Created by [LocalThunk](https://localthunk.com/) and published by [Playstack](https://www.playstack.com/).
- **AthenaEnv** - PlayStation 2 JavaScript runtime by [Daniel Santos (DanielSant0s)](https://github.com/DanielSant0s/AthenaEnv) and the ps2dev community.
- **Upstream Base** - Originally ported by [BruxinCore](https://github.com/BruxinCore/Balatro-PS2).
- **Kits Tooling** - Built with [Uppercut Labs Kits](https://kits.uppercut-labs.com).
