# Balatro PS2

Play **Balatro** on a PlayStation 2 or in PCSX2 using your own PC copy of the game.

This English-only fan port forks [BruxinCore/Balatro-PS2](https://github.com/BruxinCore/Balatro-PS2). It builds a PlayStation 2 disc image (`Balatro_PS2.iso`) from the PC game files you already own. We test scoring, seeds, starting decks, stakes, and shop rolls against Windows PC Balatro so runs follow the same rules.

> **Bring Your Own Game:** This repository contains no copyrighted Balatro files. It includes no art, audio, fonts, text, game code, or PlayStation 2 boot logos. Supply your own legal PC copy of Balatro (`Balatro.exe` on Windows, or `Balatro.love` on macOS and Linux) to build `Balatro_PS2.iso`. This project is non-commercial and has no affiliation with LocalThunk or Playstack.

## What Is Included

- **150 Jokers**, **22 Tarots**, **12 Planets** (including the 3 secret hands), and **18 Spectrals**.
- **32 Vouchers**, **32 Booster Packs**, **24 Skip Tags**, and **30 Blinds** (Small, Big, and 28 Boss and Showdown Blinds).
- **15 Decks**, **8 Stakes** (White through Gold, with Eternal, Perishable, and Rental stickers), and **20 Challenges**.
- **8 Card Enhancements**, **4 Editions** (Foil, Holographic, Polychrome, Negative), and **4 Seals** (Gold, Red, Blue, Purple).
- **Endless Mode** after Ante 8 and **Seeded Runs**.
- **High Contrast Cards**, **Game Speed** (`1x`, `2x`, `4x`), **Stake Stickers**, and **View Deck** (`Remaining` and `Full Deck` views with rank and suit counts).
- **Memory Card saves** for **3 profiles** (`P1`–`P3`), with normal unlocks, Collection tracking, Completionist+ (`0–120`), Completionist++ (`0–1200`), and **Unlock All**.
- Native **NTSC (`640x448`, 60 Hz)** video output for real CRT TVs, monitors, and PCSX2, with no software scanline filter.

## Known Limits

- **No mid-run saves:** The game saves profiles, unlocks, stickers, and settings to a PS2 Memory Card. It does not save a run in progress. Quitting to the Main Menu or turning off the console ends the current run.
- **Throwback unlock:** Because there is no Continue Run option yet, you cannot unlock **Throwback** in normal play. Turn on **Unlock All** in **Profile** if you want access to every item right away.
- **Music:** The disc includes 27 sound effects and 2 looping mono music tracks: the main theme and the Boss Blind theme. It omits the Shop, Tarot, and Planet music tracks.
- **Language and video:** The port supports English and NTSC (`640x448`) only.
- **Input:** DualShock 2 controller only.

## Build the Disc Image

### Browser Builder

You need **Python 3** (no extra packages, no FFmpeg, and no Node.js), a modern web browser, and your PC copy of Balatro (`Balatro.exe` or `Balatro.love`). The page loads a zip library from the web. Your browser processes your Balatro file locally and never uploads it.

1. Start the builder page:
   - **Windows:** Double-click `Start_Web_Builder.bat`.
   - **macOS / Linux:** Run `python3 tools/serve_web.py`.
2. Wait for the page to open in your browser.
3. Drag `Balatro.exe` or `Balatro.love` onto the page.
   Default Windows Steam path: `C:\Program Files (x86)\Steam\steamapps\common\Balatro\Balatro.exe`
4. Wait for the browser to download `Balatro_PS2.iso`.

If you already have **Node.js**, you can run `npm install` and `npm run serve:web` instead, then open `http://127.0.0.1:8080`.

### Command-Line Builder

You need **Python 3**, **FFmpeg** in `PATH`, and **Git** in `PATH` (for initial package install). You also need your PC copy of Balatro (`Balatro.exe`, `Balatro.love`, or an unpacked game folder).

1. Install Python packages:
   ```bash
   pip install -r requirements.txt
   ```
2. Build `Balatro_PS2.iso`:
   ```bash
   python tools/build_iso.py "/path/to/Balatro.exe"
   ```
3. On Windows, omit the path to auto-detect Steam, or run `Build_Balatro_PS2.bat` (or drag `Balatro.exe` onto it).

If you burn a disc for real PlayStation 2 hardware and own a raw `384x64` PS2 disc logo file, add it locally:

```bash
python tools/build_iso.py --inject-logo --logo-path /path/to/logo.raw "/path/to/Balatro.exe"
```

PCSX2 and Open PS2 Loader (OPL) do not need a disc logo.

## Play the Disc Image

- **PCSX2:** Open `Balatro_PS2.iso` directly. Attach a formatted PS2 Memory Card in Slot 1 or Slot 2 so progress saves. The game ID is `BLTR-00100` (`BLTR_001.00`).
- **Real PlayStation 2:** Load `Balatro_PS2.iso` through Open PS2 Loader (OPL) over USB, SMB, MX4SIO, or internal HDD. Insert a PS2 Memory Card in Slot 1 or Slot 2 so progress saves.

## Memory Card Saves and Profiles

- The game saves profile data and settings to `mc0:/BALATRO/save.json` (Slot 1) or `mc1:/BALATRO/save.json` (Slot 2).
- If the console finds no Memory Card, the Title Screen shows `[RAM]`. Progress clears when you close the game or power off.
- Press **Triangle** on the Title Screen (or open **Profile**) to switch between `P1`, `P2`, and `P3`. From **Profile**, you can also view Completionist+ and Completionist++ counts, toggle **Unlock All**, or reset a profile.
- Seeded runs and profiles with **Unlock All** on do not record new unlocks or stickers.

## Controls (DualShock 2)

| Button | Playing Table (Hand & Trays) | Shop | Blinds, Cash Out & Booster Packs |
| :--- | :--- | :--- | :--- |
| **D-Pad / Left Stick** | Move across Hand, Jokers, Consumables, and Deck pile | Move across Shop cards, Voucher, Packs, and owned trays | Switch between Pack cards and dealt hand (`Up`/`Down`); move cursor (`Left`/`Right`) |
| **Cross (`X`)** | Select card (max 5), use Consumable, open View Deck on Deck pile, or skip animation | Buy item, redeem Voucher, open Pack, or use owned Consumable | Select Blind, Cash Out, pick Pack card, or toggle hand target |
| **Square** | Play selected hand | Reroll Shop | Reroll Boss Blind (when allowed), or Cash Out |
| **Triangle** | Discard selected cards | Leave Shop (Next Round) | Skip Small or Big Blind, or skip Pack |
| **Circle (`O`)** | Clear card selection, or return to Hand from top trays or Deck | Return to Shop shelf from owned trays | Clear Pack hand targets, or skip Pack |
| **L1** | Sort hand by Rank; sell focused Joker or Consumable | Buy and Use Shop Consumable; sell owned Joker or Consumable | Previous tab in Menus, Collection, Run Info, and View Deck |
| **R1** | Sort hand by Suit; use focused Consumable | Same as `Cross` (Buy, Redeem, Open, Use) | Same as `Cross` in Packs; next tab in Menus, Collection, Run Info, and View Deck |
| **L2** | Toggle card or Joker reorder mode (move with `Left`/`Right`) | Toggle Joker reorder mode (requires 2+ Jokers) | — |

Available on every in-run screen:

- **R2:** Open or close **View Deck** (`Remaining` / `Full Deck`).
- **Select:** Open or close **Run Info** (`Hands`, `Blinds`, `Vouchers / Deck`).
- **Start:** Open the **Pause Menu** (`Game Speed`, `High Contrast Cards`, `Stake Stickers`, `Music`, `SFX`, `New Run`, `Main Menu`).

On the Title Screen, press **Triangle** to open **Profile**. After beating Ante 8, press **Cross (`X`)** for **Endless Mode** or **Triangle** for the Main Menu.

## Credits

- **Balatro** — [LocalThunk](https://localthunk.com/) and [Playstack](https://www.playstack.com/).
- **Upstream PS2 Port** — [BruxinCore/Balatro-PS2](https://github.com/BruxinCore/Balatro-PS2).
- **AthenaEnv** — PlayStation 2 runtime by [Daniel Santos (DanielSant0s)](https://github.com/DanielSant0s/AthenaEnv) and the ps2dev community.
