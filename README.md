# Balatro PS2

An unofficial native PlayStation 2 reimplementation of **Balatro**, built on top of the [AthenaEnv](https://github.com/DanielSant0s/AthenaEnv) runtime for the Emotion Engine (MIPS R5900), Graphics Synthesizer (GS), and SPU2 hardware.

> **Legal Notice (Bring Your Own Game):**
> This repository contains **zero** copyrighted assets, textures, audio files, fonts, or proprietary Lua source code from *Balatro*. To generate a bootable `Balatro_PS2.iso` disc image, you must own a legal PC copy of *Balatro* (Steam). This project is non-commercial and is not affiliated with, endorsed by, or connected to LocalThunk or Playstack.

---

## Web ISO Builder (No Python or FFmpeg Required)

Generate your bootable **`Balatro_PS2.iso`** directly in your browser in under 15 seconds - 100% locally on your device, with zero server uploads and zero software installation:

### **[Open Web ISO Builder → https://bruxincore.github.io/Balatro-PS2/](https://bruxincore.github.io/Balatro-PS2/)**

1. Open **[https://bruxincore.github.io/Balatro-PS2/](https://bruxincore.github.io/Balatro-PS2/)** in any modern browser.
2. Drag and drop your legal **`Balatro.exe`** from Steam (`C:\Program Files (x86)\Steam\steamapps\common\Balatro\Balatro.exe`) or `Balatro.love`.
3. Your browser extracts the LÖVE archive in memory, builds the GS VRAM texture atlases via Canvas, encodes the `.ogg` audio into PlayStation 2 SPU2 ADPCM (`.adp`) via WebAudio, and masters a bootable **`Balatro_PS2.iso`** (ISO-9660 + RockRidge + Joliet) ready for **PCSX2** or **Open PS2 Loader (OPL)**.

---

## Gerador de ISO no Navegador (Português - PT-BR)

Você **não precisa instalar Python nem FFmpeg**. Gere sua **`Balatro_PS2.iso`** direto pelo navegador em poucos segundos, 100% localmente no seu computador:

### **[Abrir Gerador de ISO Web → https://bruxincore.github.io/Balatro-PS2/](https://bruxincore.github.io/Balatro-PS2/)**

1. Acesse **[https://bruxincore.github.io/Balatro-PS2/](https://bruxincore.github.io/Balatro-PS2/)**.
2. Arraste e solte o seu arquivo **`Balatro.exe`** original da Steam (`C:\Program Files (x86)\Steam\steamapps\common\Balatro\Balatro.exe`) na carta central da mesa.
3. O navegador converte automaticamente as texturas para a VRAM do PS2, recodifica os áudios para SPU2 ADPCM (`.adp`) e baixa a sua **`Balatro_PS2.iso`** pronta para jogar no **PCSX2** ou no **PlayStation 2 real (via OPL)**.

---

## Technical Overview

The PlayStation 2 has 32 MB of main RAM, 4 MB of embedded GS eDRAM (VRAM), and 2 MB of SPU2 audio RAM, without support for LÖVE2D or GLSL fragment shaders. Rather than attempting to run desktop LÖVE2D on MIPS, **Balatro PS2** reimplements the game loop, scoring pipeline, UI layout, and asset format specifically for PS2 hardware constraints:

- **Target Resolution & Framerate:** 640x448 NTSC at a locked 60 FPS on PCSX2 and retail PlayStation 2 hardware (OPL / ESR / ODE).
- **Graphics Synthesizer (GS) VRAM Packing:**
  - Playing card faces are split across two 7x4 crisp-corner atlases (`deck_0.png`, `deck_1.png`) at `50x68` per card, preserving pixel-exact corner rank/suit indices while baking deck backs into unused atlas cells to eliminate mid-frame texture cache thrashing.
  - All 150 Jokers are repacked into a single `15x10` page (`510x500`) using bilinear downsampling with unsharp masking to fit inside a single `512x512` GS VRAM buffer.
  - Blind tokens and poker chips are downsampled from the 2x source sheets using Lanczos resampling (`44x44` per cell).
  - The GLSL background vortex shader (`background.fs`) is pre-evaluated across four color quadrants into a `256x256` bilinear-filtered texture (`bg_swirl.png`) and animated via 3-pass hardware-blended Lissajous UV orbits.
- **SPU2 Hardware ADPCM Audio:**
  - Converts `.ogg` sound effects and music tracks from the PC archive into native PlayStation 2 4-bit SPU2 ADPCM (`.adp`) streams with hardware loop flags (`0x06` loop-start / `0x03` loop-end) and zero-crossing crossfades.
- **Gameplay & Content:**
  - 150 Jokers, 22 Tarot cards, 12 Planet cards, 16 Spectral cards, 32 Vouchers, 15 Decks, 30 Blinds (Small, Big, and 28 Boss/Showdown Blinds), Card Enhancements (Bonus, Mult, Wild, Glass, Steel, Stone, Gold, Lucky), Editions (Foil, Holographic, Polychrome, Negative), and Seals.
  - Bilingual localization (**Português (PT-BR)** and **English (EN-US)**) parsed directly from the user's PC game archive at build time and toggleable in-game.

---

## Controls (DualShock 2)

| Button | Gameplay (Hand / Table) | Jokers / Consumables Tray (`L1`/`R1`) | Jimbo's Shop |
| :--- | :--- | :--- | :--- |
| **D-Pad / Left Stick** | Navigate cards in hand | Select Joker or Consumable | Navigate shop items |
| **Cross (`X`)** | Select / Deselect card (up to 5) | Reorder Joker / Use Consumable | Buy selected item / Open Pack |
| **Square** | Play selected hand | Play selected hand | Reroll shop items |
| **Circle (`O`)** | Discard selected cards | Sell selected Joker / Consumable | Sell (when tray focused) / Back |
| **Triangle** | Toggle hand sort (Rank / Suit) | Toggle hand sort (Rank / Suit) | Advance to next Blind |
| **L1 / R1** | Cycle focus: Hand / Jokers / Consumables | Cycle focus: Hand / Jokers / Consumables | Cycle focus: Shop / Jokers / Consumables |
| **L2** | Reorder focused card in hand | - | - |
| **R2** | Open Run Info / Poker Hands table | Open Run Info / Poker Hands table | Open Run Info / Poker Hands table |
| **Start** | Pause Menu (Language, Speed, CRT, Audio) | Pause Menu | Pause Menu |

---

## Alternative: Local CLI Build (Python + FFmpeg)

If you prefer building offline via command line:

```bash
pip install -r requirements.txt
python tools/build_iso.py "/path/to/Steam/steamapps/common/Balatro/Balatro.exe"
```

Or on Windows, double-click **`Build_Balatro_PS2.bat`**.

---

## Repository Structure

```text
Balatro-PS2/
├── index.html              # Zero-setup Web ISO Builder (GitHub Pages)
├── web/
│   ├── styles.css          # Balatro Design System stylesheet
│   ├── iso9660.js          # Pure-JS ISO-9660 + RockRidge + Joliet disc masterer
│   ├── builder.js          # In-browser LÖVE extractor, GS atlas packer & SPU2 ADPCM encoder
│   └── app.js              # WebGL background.fs shader & interactive UI controller
├── Build_Balatro_PS2.bat   # Offline Windows CLI ISO builder
├── requirements.txt        # Offline Python build dependencies
├── runtime/
│   ├── athena.elf          # AthenaEnv PS2 MIPS R5900 runtime binary (MIT)
│   ├── athena.ini          # Runtime boot configuration
│   ├── SYSTEM.CNF          # PlayStation 2 disc boot descriptor
│   └── pads_sheet.png      # DualShock 2 button glyph atlas
├── src/
│   └── main.js             # Balatro PS2 engine, UI renderer, and scoring logic
└── tools/
    └── build_iso.py        # Offline Python asset extractor & ISO masterer
```

---

## Credits & Acknowledgments

- **Balatro** - Created by [LocalThunk](https://localthunk.com/) and published by [Playstack](https://www.playstack.com/). Support the official release on [Steam](https://store.steampowered.com/app/2379780/Balatro/).
- **AthenaEnv** - PlayStation 2 JavaScript runtime environment by [Daniel Santos (DanielSant0s)](https://github.com/DanielSant0s/AthenaEnv) and the ps2dev community.
- **PlayStation 2 Port & Engine** - Developed by [BruxinCore](https://github.com/BruxinCore).
